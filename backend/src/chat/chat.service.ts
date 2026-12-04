<<<<<<< HEAD
import { Injectable, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
=======
import { Injectable, NotFoundException, ForbiddenException, ConflictException, Logger, BadRequestException } from '@nestjs/common';
import { NotificationAction, NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationService } from '../notifications/notification.service.js';
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
import { SendMessageDto } from './dto/send-messgae.dto.js';

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
<<<<<<< HEAD
  ) {}

  async openChat(slotId: string)
  {
=======
    private readonly notificationService: NotificationService,
  ) {}

  private readonly logger = new Logger(ChatService.name);
  async openChat(slotId: string) {
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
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

<<<<<<< HEAD
    try
    {
=======
    try {
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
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
<<<<<<< HEAD
    } 
    catch (error)
    {
      if ((error as { code?: string }).code === 'P2002')
      {
=======
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
        const chat = await this.prisma.groupChat.findUnique({
          where: { slotId },
        });

        if (chat)
          return chat;
      }

      throw error;
    }
  }

<<<<<<< HEAD
  async addParticipant(slotId: string, userId: string)
  {
=======
  async addParticipant(slotId: string, userId: string) {
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
    const chat = await this.prisma.groupChat.findUnique({
      where: { slotId },
    });

    if (!chat)
      throw new NotFoundException('Chat not found');

    if (!chat.isActive)
      throw new ConflictException('This chat is closed');

<<<<<<< HEAD
    try
    {
=======
    try {
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
      return await this.prisma.groupChatParticipant.create({
        data: {
          chatId: chat.id,
          userId,
        },
      });
<<<<<<< HEAD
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
=======
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        const participant = await this.prisma.groupChatParticipant.findUnique({
          where: {
            chatId_userId: {
              chatId: chat.id,
              userId,
            },
          },
        });
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0

        if (participant)
          return participant;
      }
<<<<<<< HEAD
=======

>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
      throw error;
    }
  }

<<<<<<< HEAD
  async removeParticipant(slotId: string, userId: string)
  {
=======
  async removeParticipant(slotId: string, userId: string) {
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
    const chat = await this.prisma.groupChat.findUnique({
      where: { slotId },
    });

    if (!chat)
      throw new NotFoundException('Chat not found');

<<<<<<< HEAD
    const participant =
      await this.prisma.groupChatParticipant.findUnique({
        where: {
          chatId_userId: {
            chatId: chat.id,
            userId,
          },
        },
      });
=======
    const participant = await this.prisma.groupChatParticipant.findUnique({
      where: {
        chatId_userId: {
          chatId: chat.id,
          userId,
        },
      },
    });
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0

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

<<<<<<< HEAD
  async closeChat(slotId: string)
  {
=======
  async closeChat(slotId: string) {
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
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

<<<<<<< HEAD
  async findChat(chatId: string)
  {
    return this.prisma.groupChat.findUnique({
      where: { id: chatId },
    });
  }

  async findChatParticipant(chatId: string, userId: string)
  {
=======
  async deleteChat(chatId: string, userId: string) {
    const participant = await this.prisma.groupChatParticipant.findUnique({
      where: {
        chatId_userId: {
          chatId,
          userId,
        },
      },
      include: {
        chat: true,
      },
    });

    if (!participant) {
      throw new NotFoundException('Chat not found');
    }

    if (participant.chat.isActive) {
      return this.prisma.groupChatParticipant.update({
        where: {
          chatId_userId: {
            chatId,
            userId,
          },
        },
        data: {
          clearedAt: new Date(),
        },
      });
    }

    return this.prisma.groupChatParticipant.update({
      where: {
        chatId_userId: {
          chatId,
          userId,
        },
      },
      data: {
        isDeleted: true,
      },
    });
  }

  async findChatParticipant(chatId: string, userId: string) {
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
    return this.prisma.groupChatParticipant.findUnique({
      where: {
        chatId_userId: {
          chatId,
          userId,
        },
      },
    });
  }

<<<<<<< HEAD
  async sendMessage( sendMessageDto: SendMessageDto, userId: string, chatId: string)
  {
    return this.prisma.$transaction(async (tx) => {
      const chat = await tx.groupChat.findUnique({
        where: { id: chatId },
=======
  async findChat(chatId: string) {
  return this.prisma.groupChat.findUnique({
    where: {
      id: chatId,
    },
    include: {
      participants: {
        where: {
          isDeleted: false,
        },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              avatarUrl: true,
            },
          },
        },
      },
    },
  });
  }
  async sendMessage(sendMessageDto: SendMessageDto, userId: string, chatId: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const chat = await tx.groupChat.findUnique({
        where: { id: chatId },
        select: {
          isActive: true,
          slot: {
            select: {
              title: true,
            },
          },
          participants: {
            select: {
              userId: true,
            },
          },
        },
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
      });

      if (!chat)
        throw new NotFoundException('Chat not found');

      if (!chat.isActive)
        throw new ConflictException('This chat is closed');

<<<<<<< HEAD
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
=======
      const participant = await tx.groupChatParticipant.findUnique({
        where: {
          chatId_userId: {
            chatId,
            userId,
          },
        },
      });

      if (!participant)
        throw new ForbiddenException('You are not a participant in this chat');

      const message = await tx.message.create({
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
        data: {
          chatId,
          senderId: userId,
          content: sendMessageDto.content,
        },
      });
<<<<<<< HEAD
    });
  }


  async getMessages(chatId: string, userId: string)
  {
    const participant = await this.findChatParticipant(chatId, userId);

    if (!participant)
      throw new ForbiddenException('You are not a participant in this chat')

    return this.prisma.message.findMany({
      where: { chatId },
=======

      const recipientIds = chat.participants
        .map((participant) => participant.userId)
        .filter((participantId) => participantId !== userId);

      return {
        message,
        recipientIds,
        chatTitle: chat.slot.title,
      };
    });

    const notificationResults = await Promise.allSettled(
      result.recipientIds.map((recipientId) =>
        this.notificationService.createNotification({
          userId: recipientId,
          actorId: userId,
          type: NotificationType.CHAT,
          action: NotificationAction.CREATED,
          title: 'New message',
          message: `You have a new message in ${result.chatTitle}.`,
          data: {
            chatId,
          },
        }),
      ),
    );
    
    notificationResults.forEach((notificationResult) => {
      if (notificationResult.status === 'rejected') {
        this.logger.error(
          'Failed to create chat message notification',
          notificationResult.reason instanceof Error
            ? notificationResult.reason.stack
            : String(notificationResult.reason),
        );
      }
    });

    return result.message;
  }

  async getMessages(chatId: string, userId: string) {
    const participant = await this.findChatParticipant(chatId, userId);

    if (!participant) {
      throw new ForbiddenException('You are not a participant in this chat');
    }

    return this.prisma.message.findMany({
      where: {
        chatId,
        createdAt: {
          gt: participant.clearedAt ?? new Date(0),
        },
      },
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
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
<<<<<<< HEAD
=======
                avatarUrl: true,
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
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
<<<<<<< HEAD
=======
      currentUserId: userId,
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
      title: chat.slot.title,
      isActive: chat.isActive,
      participants: chat.participants.map((p) => p.user),
    };
  }
<<<<<<< HEAD
}

=======

  async getUserChats(userId: string) {
    const chats = await this.prisma.groupChat.findMany({
      where: {
        participants: {
          some: {
            userId,
            isDeleted: false,
          },
        },
      },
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
            userId: true,
            clearedAt: true,
            user: {
              select: {
                id: true,
                username: true,
                avatarUrl: true,
              },
            },
          },
        },
        messages: {
          take: 1,
          orderBy: {
            createdAt: 'desc',
          },
          select: {
            id: true,
            senderId: true,
            content: true,
            createdAt: true,
          },
        },
      },
    });
  
    return chats
      .map((chat) => {
        const currentParticipant = chat.participants.find(
          (participant) => participant.userId === userId,
        );
      
        const lastMessage = chat.messages[0] ?? null;
      
        return {
          id: chat.id,
          currentUserId: userId,
          title: chat.slot.title,
          isActive: chat.isActive,
          participants: chat.participants.map(
            (participant) => participant.user,
          ),
          lastMessage:
            lastMessage &&
            lastMessage.createdAt > (currentParticipant?.clearedAt ?? new Date(0))
              ? lastMessage
              : null,
        };
      })
      .sort((a, b) => {
        const aDate = a.lastMessage?.createdAt.getTime() ?? 0;
        const bDate = b.lastMessage?.createdAt.getTime() ?? 0;
        return bDate - aDate;
      });
  }
}



>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
