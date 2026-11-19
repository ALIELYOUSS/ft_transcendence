import { SendMessageDto } from './dto/send-messgae.dto.js';
import type { Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { ChatService } from './chat.service.js';
interface AuthenticatedRequest extends Request {
    user: {
        sub: string;
    };
}
export declare class ChatController {
    private readonly chatService;
    private readonly config;
    constructor(chatService: ChatService, config: ConfigService);
    getMessage(chatId: string, req: AuthenticatedRequest): Promise<{
        content: string;
        id: string;
        createdAt: Date;
        chatId: string;
        senderId: string;
    }[]>;
    sendMessage(chatId: string, message: SendMessageDto, req: AuthenticatedRequest): Promise<{
        content: string;
        id: string;
        createdAt: Date;
        chatId: string;
        senderId: string;
    }>;
    getChatDetails(chatId: string, req: AuthenticatedRequest): Promise<{
        id: string;
        title: string;
        isActive: boolean;
        participants: {
            id: string;
            username: string;
        }[];
    }>;
}
export {};
