import { SubscribeMessage, WebSocketGateway, OnGatewayConnection, OnGatewayDisconnect, WsException, WebSocketServer } from '@nestjs/websockets';
import { HttpException, UsePipes, ValidationPipe, } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Server, Socket } from 'socket.io';
import { ACCESS_TOKEN_COOKIE } from '../auth/cookies/auth-cookies.js';
import { readUserIdFromAccessToken } from '../auth/jwt/tokens.js';
import { ChatService } from './chat.service.js';
import { SendChatMessageDto } from './dto/send-chat-message.dto.js';
import { JoinChatDto } from './dto/join-chat.dto.js';

function getAccessToken(client: Socket): string | undefined {
  const cookieHeader = client.handshake.headers.cookie;

  if (!cookieHeader)
    return undefined;

  const cookie = cookieHeader
    .split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${ACCESS_TOKEN_COOKIE}=`));

  return cookie
    ? decodeURIComponent(cookie.slice(ACCESS_TOKEN_COOKIE.length + 1))
    : undefined;
}

@WebSocketGateway()
export class ChatGateway
  implements OnGatewayConnection, OnGatewayDisconnect //interfaces tells nestjs that this class will handle WebSocket connections and disconnections
{
  private readonly socketClients: Map<string, Set<string>> = new Map();

  @WebSocketServer()
  server!: Server;

  constructor(private readonly chatService: ChatService) {}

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

    client.data.userId = userId;

    let sockets = this.socketClients.get(userId);
    const isFirstConnection = !sockets;

    if (!sockets) {
      sockets = new Set<string>();
      this.socketClients.set(userId, sockets);
    }

    sockets.add(client.id);

    await client.join(`user:${userId}`);

    if (isFirstConnection) {
      this.server.emit('userOnline', { userId });
    }
  }

  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @SubscribeMessage('joinChat')
  async handleJoinChat(client: Socket, ChatId: JoinChatDto) {
    const userId = client.data.userId;

    if (!userId) {
      throw new WsException('Unauthorized');
    }

    const { chatId } = ChatId;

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
  @SubscribeMessage('sendMessage')
  async handleSendMessage(client: Socket, data: SendChatMessageDto) {
    const userId = client.data.userId;

    if (!userId) {
      throw new WsException('Unauthorized');
    }

    const { chatId, content, attachmentIds } = data;

    if (!client.rooms.has(chatId)) {
      throw new WsException('You must join this chat first');
    }

    try {
      const message = await this.chatService.sendMessage(
        { content, attachmentIds },
        userId,
        chatId,
      );

      const chat = await this.chatService.findChat(chatId);

      if (!chat) {
        throw new WsException('Chat not found');
      }

      for (const participant of chat.participants) {
        this.server
          .to(`user:${participant.userId}`)
          .emit('newMessage', message);
      }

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
    const userId = client.data.userId;

    if (!userId) {
      throw new WsException('Unauthorized');
    }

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

    if (!sockets)
      return;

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

  @SubscribeMessage('getOnlineUsers')
  handleGetOnlineUsers(client: Socket) {
    const userId = client.data.userId;

    if (!userId) {
      throw new WsException('Unauthorized');
    }

    return {
      event: 'onlineUsers',
      data: Array.from(this.socketClients.keys()),
    };
  }

  handleDisconnect(client: Socket) {
    const userId = client.data.userId;

    if (!userId)
      return;

    const sockets = this.socketClients.get(userId);

    if (!sockets)
      return;

    sockets.delete(client.id);

    if (sockets.size === 0)
    {
      this.socketClients.delete(userId);
      this.server.emit('userOffline', { userId });
    }
  }
}



