
import { SubscribeMessage, WebSocketGateway, OnGatewayConnection, OnGatewayDisconnect, WsException, WebSocketServer } from '@nestjs/websockets';
import { UsePipes, ValidationPipe, Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import * as Jwt from 'jsonwebtoken';
import { ChatService } from './chat.service.js';
import { SendChatMessageDto } from './dto/send-chat-message.dto.js';
import { JoinChatDto } from './dto/join-chat.dto.js';

@WebSocketGateway()
export class ChatGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly socketClients: Map<string, Set<string>> = new Map();
  private readonly logger = new Logger(ChatGateway.name);

  @WebSocketServer()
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

    const { chatId } = data;

    const chat = await this.chatService.findChat(chatId);

    if (!chat)
      throw new WsException('Chat not found');

    if (!chat.isActive)
      throw new WsException('This chat is closed');

    const participant = await this.chatService.findChatParticipant(chatId, userId);

    if (!participant)
      throw new WsException('You are not a participant in this chat');

    await client.join(chatId);

    this.logger.log(`User ${userId} joined chat ${chatId}`);
  }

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

    await client.leave(chatId);

    this.logger.log(`User ${userId} left chat ${chatId}`);
  }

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

