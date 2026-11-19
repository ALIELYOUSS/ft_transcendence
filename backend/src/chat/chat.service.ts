import { Injectable, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { SendMessageDto } from './dto/send-messgae.dto.js';

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async openChat(slotId: string)
  {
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
      throw new NotFoundException('Slot not found');

    const existingChat = await this.prisma.groupChat.findUnique({
      where: { slotId },
    });

    if (existingChat)
      return existingChat;

    try
    {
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
    catch (error)
    {
      if ((error as { code?: string }).code === 'P2002')
      {
        const chat = await this.prisma.groupChat.findUnique({
          where: { slotId },
        });

        if (chat)
          return chat;
      }

      throw error;
    }
  }

  async addParticipant(slotId: string, userId: string)
  {
    const chat = await this.prisma.groupChat.findUnique({
      where: { slotId },
    });

    if (!chat)
      throw new NotFoundException('Chat not found');

    if (!chat.isActive)
      throw new ConflictException('This chat is closed');

    try
    {
      return await this.prisma.groupChatParticipant.create({
        data: {
          chatId: chat.id,
          userId,
        },
      });
    }
    catch (error)
    {
      if ((error as { code?: string }).code === 'P2002')
      {
        const participant =
          await this.prisma.groupChatParticipant.findUnique({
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

  async removeParticipant(slotId: string, userId: string)
  {
    const chat = await this.prisma.groupChat.findUnique({
      where: { slotId },
    });

    if (!chat)
      throw new NotFoundException('Chat not found');

    const participant =
      await this.prisma.groupChatParticipant.findUnique({
        where: {
          chatId_userId: {
            chatId: chat.id,
            userId,
          },
        },
      });

    if (!participant)
      throw new NotFoundException('Chat participant not found');

    return this.prisma.groupChatParticipant.delete({
      where: {
        chatId_userId: {
          chatId: chat.id,
          userId,
        },
      },
    });
  }

  async closeChat(slotId: string)
  {
    const chat = await this.prisma.groupChat.findUnique({
      where: { slotId },
    });

    if (!chat)
      throw new NotFoundException('Chat not found');

    return this.prisma.groupChat.update({
      where: { id: chat.id },
      data: {
        isActive: false,
      },
    });
  }

  async findChat(chatId: string)
  {
    return this.prisma.groupChat.findUnique({
      where: { id: chatId },
    });
  }

  async findChatParticipant(chatId: string, userId: string)
  {
    return this.prisma.groupChatParticipant.findUnique({
      where: {
        chatId_userId: {
          chatId,
          userId,
        },
      },
    });
  }

  async sendMessage( sendMessageDto: SendMessageDto, userId: string, chatId: string)
  {
    return this.prisma.$transaction(async (tx) => {
      const chat = await tx.groupChat.findUnique({
        where: { id: chatId },
      });

      if (!chat)
        throw new NotFoundException('Chat not found');

      if (!chat.isActive)
        throw new ConflictException('This chat is closed');

      const participant =
        await tx.groupChatParticipant.findUnique({
          where: {
            chatId_userId: {
              chatId,
              userId,
            },
          },
        });

      if (!participant)
        throw new ForbiddenException('You are not a participant in this chat');
      return tx.message.create({
        data: {
          chatId,
          senderId: userId,
          content: sendMessageDto.content,
        },
      });
    });
  }


  async getMessages(chatId: string, userId: string)
  {
    const participant = await this.findChatParticipant(chatId, userId);

    if (!participant)
      throw new ForbiddenException('You are not a participant in this chat')

    return this.prisma.message.findMany({
      where: { chatId },
      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  async getChatDetails(chatId: string, userId: string) {
    const participant = await this.findChatParticipant(chatId, userId);

    if (!participant)
      throw new ForbiddenException('You are not a participant in this chat');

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
      throw new NotFoundException('Chat not found');

    return {
      id: chat.id,
      title: chat.slot.title,
      isActive: chat.isActive,
      participants: chat.participants.map((p) => p.user),
    };
  }
}

