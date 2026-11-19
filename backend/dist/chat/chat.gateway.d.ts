import { OnGatewayConnection, OnGatewayDisconnect } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service.js';
import { SendChatMessageDto } from './dto/send-chat-message.dto.js';
import { JoinChatDto } from './dto/join-chat.dto.js';
export declare class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
    private readonly chatService;
    private readonly socketClients;
    private readonly logger;
    server: Server;
    constructor(chatService: ChatService);
    handleConnection(client: Socket): void;
    handleJoinChat(client: Socket, data: JoinChatDto): Promise<void>;
    handleSendMessage(client: Socket, data: SendChatMessageDto): Promise<void>;
    removeUserFromRoom(userId: string, chatId: string): void;
    handleLeaveChat(client: Socket, data: JoinChatDto): Promise<void>;
    handleDisconnect(client: Socket): void;
}
