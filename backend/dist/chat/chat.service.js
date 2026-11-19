"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChatService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_js_1 = require("../prisma/prisma.service.js");
let ChatService = class ChatService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async openChat(slotId) {
        const slot = await this.prisma.slot.findUnique({
            where: { id: slotId },
            select: {
                participants: {
                    select: {
                        userId: true,
                    },
                },
            },
        });
        if (!slot)
            throw new common_1.NotFoundException('Slot not found');
        const existingChat = await this.prisma.groupChat.findUnique({
            where: { slotId },
        });
        if (existingChat)
            return existingChat;
        try {
            return await this.prisma.groupChat.create({
                data: {
                    slotId,
                    participants: {
                        create: slot.participants.map((participant) => ({
                            userId: participant.userId,
                        })),
                    },
                },
                include: {
                    participants: true,
                },
            });
        }
        catch (error) {
            if (error.code === 'P2002') {
                const chat = await this.prisma.groupChat.findUnique({
                    where: { slotId },
                });
                if (chat)
                    return chat;
            }
            throw error;
        }
    }
    async addParticipant(slotId, userId) {
        const chat = await this.prisma.groupChat.findUnique({
            where: { slotId },
        });
        if (!chat)
            throw new common_1.NotFoundException('Chat not found');
        if (!chat.isActive)
            throw new common_1.ConflictException('This chat is closed');
        try {
            return await this.prisma.groupChatParticipant.create({
                data: {
                    chatId: chat.id,
                    userId,
                },
            });
        }
        catch (error) {
            if (error.code === 'P2002') {
                const participant = await this.prisma.groupChatParticipant.findUnique({
                    where: {
                        chatId_userId: {
                            chatId: chat.id,
                            userId,
                        },
                    },
                });
                if (participant)
                    return participant;
            }
            throw error;
        }
    }
    async removeParticipant(slotId, userId) {
        const chat = await this.prisma.groupChat.findUnique({
            where: { slotId },
        });
        if (!chat)
            throw new common_1.NotFoundException('Chat not found');
        const participant = await this.prisma.groupChatParticipant.findUnique({
            where: {
                chatId_userId: {
                    chatId: chat.id,
                    userId,
                },
            },
        });
        if (!participant)
            throw new common_1.NotFoundException('Chat participant not found');
        return this.prisma.groupChatParticipant.delete({
            where: {
                chatId_userId: {
                    chatId: chat.id,
                    userId,
                },
            },
        });
    }
    async closeChat(slotId) {
        const chat = await this.prisma.groupChat.findUnique({
            where: { slotId },
        });
        if (!chat)
            throw new common_1.NotFoundException('Chat not found');
        return this.prisma.groupChat.update({
            where: { id: chat.id },
            data: {
                isActive: false,
            },
        });
    }
    async findChat(chatId) {
        return this.prisma.groupChat.findUnique({
            where: { id: chatId },
        });
    }
    async findChatParticipant(chatId, userId) {
        return this.prisma.groupChatParticipant.findUnique({
            where: {
                chatId_userId: {
                    chatId,
                    userId,
                },
            },
        });
    }
    async sendMessage(sendMessageDto, userId, chatId) {
        return this.prisma.$transaction(async (tx) => {
            const chat = await tx.groupChat.findUnique({
                where: { id: chatId },
            });
            if (!chat)
                throw new common_1.NotFoundException('Chat not found');
            if (!chat.isActive)
                throw new common_1.ConflictException('This chat is closed');
            const participant = await tx.groupChatParticipant.findUnique({
                where: {
                    chatId_userId: {
                        chatId,
                        userId,
                    },
                },
            });
            if (!participant)
                throw new common_1.ForbiddenException('You are not a participant in this chat');
            return tx.message.create({
                data: {
                    chatId,
                    senderId: userId,
                    content: sendMessageDto.content,
                },
            });
        });
    }
    async getMessages(chatId, userId) {
        const participant = await this.findChatParticipant(chatId, userId);
        if (!participant)
            throw new common_1.ForbiddenException('You are not a participant in this chat');
        return this.prisma.message.findMany({
            where: { chatId },
            orderBy: {
                createdAt: 'asc',
            },
        });
    }
    async getChatDetails(chatId, userId) {
        const participant = await this.findChatParticipant(chatId, userId);
        if (!participant)
            throw new common_1.ForbiddenException('You are not a participant in this chat');
        const chat = await this.prisma.groupChat.findUnique({
            where: { id: chatId },
            select: {
                id: true,
                isActive: true,
                slot: {
                    select: {
                        title: true,
                    },
                },
                participants: {
                    select: {
                        user: {
                            select: {
                                id: true,
                                username: true,
                            },
                        },
                    },
                },
            },
        });
        if (!chat)
            throw new common_1.NotFoundException('Chat not found');
        return {
            id: chat.id,
            title: chat.slot.title,
            isActive: chat.isActive,
            participants: chat.participants.map((p) => p.user),
        };
    }
};
exports.ChatService = ChatService;
exports.ChatService = ChatService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_js_1.PrismaService])
], ChatService);
//# sourceMappingURL=chat.service.js.map