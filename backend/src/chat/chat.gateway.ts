import { SubscribeMessage, WebSocketGateway, OnGatewayConnection, OnGatewayDisconnect, WsException, WebSocketServer } from '@nestjs/websockets';
import { ArgumentsHost, BadRequestException, ExceptionFilter, HttpException, UseFilters, UsePipes, ValidationPipe, Catch } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Server, Socket } from 'socket.io';
import { ACCESS_TOKEN_COOKIE } from '../auth/cookies/auth-cookies.js';
import { readUserIdFromAccessToken } from '../auth/jwt/tokens.js';
import { ChatService } from './chat.service.js';
import { SendChatMessageDto } from './dto/send-chat-message.dto.js';
import { JoinChatDto } from './dto/join-chat.dto.js';

function getAccessToken(client: Socket): string | undefined {
  const cookieHeader = client.handshake.headers.cookie;

  if (!cookieHeader) {
    return undefined;
  }

  const cookie = cookieHeader
    .split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${ACCESS_TOKEN_COOKIE}=`));

  if (!cookie) {
    return undefined;
  }

  try {
    return decodeURIComponent(
      cookie.slice(ACCESS_TOKEN_COOKIE.length + 1),
    );
  } catch {
    return undefined;
  }
}

function getTokenExpiry(token: string): number | null {
  try {
    const payload = token.split('.')[1];

    if (!payload) {
      return null;
    }

    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    );

    if (typeof decoded.exp !== 'number') {
      return null;
    }

    return decoded.exp * 1000;
  } catch {
    return null;
  }
}

@Catch(BadRequestException)
class ChatValidationExceptionFilter
  implements ExceptionFilter<BadRequestException>
{
  catch(exception: BadRequestException, host: ArgumentsHost) {
    const response = exception.getResponse();
    const responseMessage = typeof response === 'object' && response !== null && 'message' in response ? response.message : exception.message;
    const message = Array.isArray(responseMessage) ? responseMessage.join('; ') : typeof responseMessage === 'string' ? responseMessage : exception.message;

    host.switchToWs().getClient<Socket>().emit('exception', {
      status: 'error',
      message,
    });
  }
}

@WebSocketGateway()
export class ChatGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly socketClients: Map<string, Set<string>> = new Map();
  private readonly onlineVisibility: Map<string, boolean> = new Map();

  @WebSocketServer()
  server!: Server;

  constructor(private readonly chatService: ChatService) {}

  private ensureAuthenticated(client: Socket): string {
    const userId = client.data.userId;
    const expiresAt = client.data.tokenExpiresAt;

    if (
      !userId ||
      typeof expiresAt !== 'number' ||
      Date.now() >= expiresAt
    ) {
      client.disconnect(true);
      throw new WsException('Unauthorized');
    }

    return userId;
  }

  private async getOnlineVisibility(userId: string): Promise<boolean> {
    const settings = await this.chatService['prisma'].userSettings.findUnique({
      where: { userId },
      select: { showOnlineStatus: true },
    });

    return settings?.showOnlineStatus ?? true;
  }

  async handleConnection(client: Socket) {
    const token = getAccessToken(client);

    if (!token) {
      client.disconnect(true);
      return;
    }

    const userId = readUserIdFromAccessToken(token);

    if (!userId) {
      client.disconnect(true);
      return;
    }

    const expiresAt = getTokenExpiry(token);

    if (!expiresAt || Date.now() >= expiresAt) {
      client.disconnect(true);
      return;
    }

    let showOnlineStatus: boolean;

    try {
      showOnlineStatus = await this.getOnlineVisibility(userId);
    } catch { 
      client.disconnect(true);
      return;
    }

    client.data.userId = userId;
    client.data.tokenExpiresAt = expiresAt;

    client.data.tokenExpiryTimer = setTimeout(() => {
      client.disconnect(true);
    }, expiresAt - Date.now());

    let sockets = this.socketClients.get(userId);
    const isFirstConnection = !sockets;

    if (!sockets) {
      sockets = new Set<string>();
      this.socketClients.set(userId, sockets);
    }

    sockets.add(client.id);

    this.onlineVisibility.set(userId, showOnlineStatus);

    await client.join(`user:${userId}`);

    if (isFirstConnection && showOnlineStatus) {
      this.server.emit('userOnline', { userId });
    }
  }

  @OnEvent('chat.message.created')
  handleMessageCreated(payload: {
    participantIds: string[];
    message: unknown;
  }) {
    for (const userId of payload.participantIds) {
      this.server
        .to(`user:${userId}`)
        .emit('newMessage', payload.message);
    }
  }

  @OnEvent('privacy.online-status.updated')
  handleOnlineStatusUpdated(payload: {
    userId: string;
    showOnlineStatus: boolean;
  }) {
    const { userId, showOnlineStatus } = payload;
    const sockets = this.socketClients.get(userId);
  
    if (!sockets?.size) return;
  
    const wasVisible = this.onlineVisibility.get(userId);
    this.onlineVisibility.set(userId, showOnlineStatus);
  
    if (wasVisible === undefined || wasVisible === showOnlineStatus) return;
  
    this.server.emit(
      showOnlineStatus ? 'userOnline' : 'userOffline',
      { userId },
    );
  }

  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @SubscribeMessage('joinChat')
  async handleJoinChat(client: Socket, data: JoinChatDto) {
    const userId = this.ensureAuthenticated(client);
    const { chatId } = data;

    const chat = await this.chatService.findChat(chatId);

    if (!chat) {
      throw new WsException('Chat not found');
    }

    if (!chat.isActive) {
      throw new WsException('This chat is closed');
    }

    const participant = await this.chatService.findChatParticipant(
      chatId,
      userId,
    );

    if (!participant) {
      throw new WsException('You are not a participant in this chat');
    }

    await client.join(chatId);
  }

  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @UseFilters(new ChatValidationExceptionFilter())
  @SubscribeMessage('sendMessage')
  async handleSendMessage(client: Socket, data: SendChatMessageDto) {
    const userId = this.ensureAuthenticated(client);
    const { chatId, content, attachmentIds } = data;

    if (!client.rooms.has(chatId)) {
      throw new WsException('You must join this chat first');
    }

    try {
      await this.chatService.sendMessage(
        { content, attachmentIds },
        userId,
        chatId,
      );
    } catch (error) {
      if (error instanceof WsException) {
        throw error;
      }

      if (error instanceof HttpException) {
        throw new WsException(error.message);
      }

      throw new WsException('Unable to send message. Please try again.');
    }
  }

  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @SubscribeMessage('leaveChat')
  async handleLeaveChat(client: Socket, data: JoinChatDto) {
    const userId = this.ensureAuthenticated(client);
    const { chatId } = data;

    const participant = await this.chatService.findChatParticipant(
      chatId,
      userId,
    );

    if (!participant) {
      throw new WsException('You are not a participant in this chat');
    }

    await client.leave(chatId);
  }

  removeUserFromRoom(userId: string, chatId: string) {
    const sockets = this.socketClients.get(userId);

    if (!sockets) {
      return;
    }

    for (const socketId of sockets) {
      const socket = this.server.sockets.sockets.get(socketId);

      if (socket) {
        socket.leave(chatId);
      }
    }
  }

  notifyUser(userId: string, notification: unknown) {
    this.server.to(`user:${userId}`).emit('newNotification', notification);
  }

  @OnEvent('notification.created')
  handleNotificationCreated(payload: {
    userId: string;
    notification: unknown;
  }) {
    this.notifyUser(payload.userId, payload.notification);
  }

  disconnectUserSockets(userId: string) {
    this.server.in(`user:${userId}`).disconnectSockets(true);
  }

  @OnEvent('auth.user.invalidated')
  handleUserInvalidated(payload: { userId: string }) {
    this.disconnectUserSockets(payload.userId);
  }

  @SubscribeMessage('getOnlineUsers')
  async handleGetOnlineUsers(client: Socket) {
    this.ensureAuthenticated(client);

    const visibleUsers: string[] = [];

    for (const userId of this.socketClients.keys()) {
      let isVisible = this.onlineVisibility.get(userId);
      if (isVisible === undefined) {
        isVisible = await this.getOnlineVisibility(userId);
        this.onlineVisibility.set(userId, isVisible);
      }

      if (isVisible) {
        visibleUsers.push(userId);
      }
    }

    return {
      event: 'onlineUsers',
      data: visibleUsers,
    };
  }

  handleDisconnect(client: Socket) {
    clearTimeout(client.data.tokenExpiryTimer);

    const userId = client.data.userId;

    if (!userId) {
      return;
    }

    const sockets = this.socketClients.get(userId);

    if (!sockets) {
      return;
    }

    sockets.delete(client.id);

    if (sockets.size === 0) {
      this.socketClients.delete(userId);

      const wasVisible = this.onlineVisibility.get(userId);
      this.onlineVisibility.delete(userId);

      if (wasVisible) {
        this.server.emit('userOffline', { userId });
      }
    }
  }
}