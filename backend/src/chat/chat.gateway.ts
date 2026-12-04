<<<<<<< HEAD

import { SubscribeMessage, WebSocketGateway, OnGatewayConnection, OnGatewayDisconnect, WsException, WebSocketServer } from '@nestjs/websockets';
import { UsePipes, ValidationPipe, Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import * as Jwt from 'jsonwebtoken';
=======
import { SubscribeMessage, WebSocketGateway, OnGatewayConnection, OnGatewayDisconnect, WsException, WebSocketServer } from '@nestjs/websockets';
import { UsePipes, ValidationPipe, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Server, Socket } from 'socket.io';
import { ACCESS_TOKEN_COOKIE } from '../auth/cookies/auth-cookies.js';
import { readUserIdFromAccessToken } from '../auth/jwt/tokens.js';
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
import { ChatService } from './chat.service.js';
import { SendChatMessageDto } from './dto/send-chat-message.dto.js';
import { JoinChatDto } from './dto/join-chat.dto.js';

<<<<<<< HEAD
=======
function getAccessToken(client: Socket): string | undefined {
  const cookieHeader = client.handshake.headers.cookie;

  if (!cookieHeader) return undefined;

  const cookie = cookieHeader
    .split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${ACCESS_TOKEN_COOKIE}=`));

  return cookie
    ? decodeURIComponent(cookie.slice(ACCESS_TOKEN_COOKIE.length + 1))
    : undefined;
}

>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
@WebSocketGateway()
export class ChatGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly socketClients: Map<string, Set<string>> = new Map();
  private readonly logger = new Logger(ChatGateway.name);

  @WebSocketServer()
<<<<<<< HEAD
  server: Server;

  constructor(
    private readonly chatService: ChatService,
  ) {}

  handleConnection(client: Socket)
  {
    const token = client.handshake.auth?.token;

    if (!token)
    {
      client.disconnect();
      return;
    }

    try
    {
      const payload = Jwt.verify(token, process.env.ACCESS_TOKEN_SECRET!,);
      if (typeof payload === 'string' || !payload.sub)
      {
        client.disconnect();
        return;
      }

      const userId = payload.sub;
      client.data.userId = userId;

      let sockets = this.socketClients.get(userId);

      if (!sockets)
      {
        sockets = new Set<string>();
        this.socketClients.set(userId, sockets);
      }

      sockets.add(client.id);
    }
    catch (error)
    {
      client.disconnect();
      return;
    }

    this.logger.log(`Client connected: ${client.id}`);
  }

  @UsePipes(new ValidationPipe({ whitelist: true, transform: true,}))
  @SubscribeMessage('joinChat')
  async handleJoinChat(client: Socket, data: JoinChatDto)
  {
    const userId = client.data.userId;

    if (!userId)
      throw new WsException('Unauthorized');
=======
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

    this.logger.log(`User ${userId} connected with socket ${client.id}`);
  }

  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @SubscribeMessage('joinChat')
  async handleJoinChat(client: Socket, data: JoinChatDto) {
    const userId = client.data.userId;

    if (!userId) {
      throw new WsException('Unauthorized');
    }
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0

    const { chatId } = data;

    const chat = await this.chatService.findChat(chatId);

<<<<<<< HEAD
    if (!chat)
      throw new WsException('Chat not found');

    if (!chat.isActive)
      throw new WsException('This chat is closed');

    const participant = await this.chatService.findChatParticipant(chatId, userId);

    if (!participant)
      throw new WsException('You are not a participant in this chat');
=======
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
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0

    await client.join(chatId);

    this.logger.log(`User ${userId} joined chat ${chatId}`);
  }

<<<<<<< HEAD
  @UsePipes(new ValidationPipe({whitelist: true, transform: true,}))
  @SubscribeMessage('sendMessage')
  async handleSendMessage(client: Socket, data: SendChatMessageDto)
  {
    const userId = client.data.userId;

    if (!userId)
      throw new WsException('Unauthorized');

    const { chatId, content } = data;

    if (!client.rooms.has(chatId))
      throw new WsException('You must join this chat first');

    const message = await this.chatService.sendMessage( { content }, userId, chatId, );

    this.server.to(chatId).emit('newMessage', message);
  }

  removeUserFromRoom(userId: string, chatId: string)
  {
    const sockets = this.socketClients.get(userId);

    if (!sockets)
      return;

    for (const socketId of sockets) {
      const socket = this.server.sockets.sockets.get(socketId);

      if (socket)
        socket.leave(chatId);
    }
  }

  @UsePipes(new ValidationPipe({ whitelist: true, transform: true, }))
  @SubscribeMessage('leaveChat')
  async handleLeaveChat(client: Socket, data: JoinChatDto)
  {
    const userId = client.data.userId;

    if (!userId)
      throw new WsException('Unauthorized');

    const { chatId } = data;

    const participant = await this.chatService.findChatParticipant(chatId, userId);

    if (!participant)
      throw new WsException('You are not a participant in this chat');
=======
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @SubscribeMessage('sendMessage')
  async handleSendMessage(client: Socket, data: SendChatMessageDto) {
    const userId = client.data.userId;

    if (!userId) {
      throw new WsException('Unauthorized');
    }

    const { chatId, content } = data;

    if (!client.rooms.has(chatId)) {
      throw new WsException('You must join this chat first');
    }

    const message = await this.chatService.sendMessage(
      { content },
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
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0

    await client.leave(chatId);

    this.logger.log(`User ${userId} left chat ${chatId}`);
  }

<<<<<<< HEAD
  handleDisconnect(client: Socket)
  {
    const userId = client.data.userId;
    if (!userId)
      return;

    const sockets = this.socketClients.get(userId);

    if (!sockets)
      return;

    sockets.delete(client.id);

    if (sockets.size === 0)
      this.socketClients.delete(userId);

    this.logger.log(`Client disconnected: ${client.id}`);
  }
}

=======
  removeUserFromRoom(userId: string, chatId: string) {
    const sockets = this.socketClients.get(userId);

    if (!sockets) return;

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

    if (!userId) return;

    const sockets = this.socketClients.get(userId);

    if (!sockets) return;

    sockets.delete(client.id);

    if (sockets.size === 0) {
      this.socketClients.delete(userId);
      this.server.emit('userOffline', { userId });
    }

    this.logger.log(`User ${userId} disconnected with socket ${client.id}`);
  }
}




>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
