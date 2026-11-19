import { PrismaService } from '../prisma/prisma.service.js';
import { SendMessageDto } from './dto/send-messgae.dto.js';
export declare class ChatService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    openChat(slotId: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        slotId: string;
        isActive: boolean;
    }>;
    addParticipant(slotId: string, userId: string): Promise<{
        id: string;
        createdAt: Date;
        userId: string;
        chatId: string;
    }>;
    removeParticipant(slotId: string, userId: string): Promise<{
        id: string;
        createdAt: Date;
        userId: string;
        chatId: string;
    }>;
    closeChat(slotId: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        slotId: string;
        isActive: boolean;
    }>;
    findChat(chatId: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        slotId: string;
        isActive: boolean;
    } | null>;
    findChatParticipant(chatId: string, userId: string): Promise<{
        id: string;
        createdAt: Date;
        userId: string;
        chatId: string;
    } | null>;
    sendMessage(sendMessageDto: SendMessageDto, userId: string, chatId: string): Promise<{
        content: string;
        id: string;
        createdAt: Date;
        chatId: string;
        senderId: string;
    }>;
    getMessages(chatId: string, userId: string): Promise<{
        content: string;
        id: string;
        createdAt: Date;
        chatId: string;
        senderId: string;
    }[]>;
    getChatDetails(chatId: string, userId: string): Promise<{
        id: string;
        title: string;
        isActive: boolean;
        participants: {
            id: string;
            username: string;
        }[];
    }>;
}
