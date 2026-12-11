import { Injectable, NotFoundException, ForbiddenException, ConflictException, Logger, BadRequestException, } from '@nestjs/common';
import { isUUID } from 'class-validator';
import { FriendStatus, NotificationAction, NotificationType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationService } from '../notifications/notification.service.js';
import { SendMessageDto } from './dto/send-messgae.dto.js';
import { EventEmitter2 } from '@nestjs/event-emitter';

type MessageCursor = {
  createdAt: Date;
  id: string;
};

function parseMessageCursor(value: string): MessageCursor {
  let parsed: unknown;

  try {
    parsed = JSON.parse(value);
  } catch {
    throw new BadRequestException('Invalid message cursor');
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    Array.isArray(parsed)
  ) {
    throw new BadRequestException('Invalid message cursor');
  }

  const cursor = parsed as Record<string, unknown>;

  if (
    typeof cursor.createdAt !== 'string' ||
    typeof cursor.id !== 'string' ||
    !isUUID(cursor.id)
  ) {
    throw new BadRequestException('Invalid message cursor');
  }

  const createdAt = new Date(cursor.createdAt);

  if (Number.isNaN(createdAt.getTime())) {
    throw new BadRequestException('Invalid message cursor');
  }

  return { createdAt, id: cursor.id };
}

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private readonly logger = new Logger(ChatService.name);

  async openChat(slotId: string) {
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

  async openDirectChat(userId: string, otherUserId: string) {
    if (userId === otherUserId) {
      throw new BadRequestException('You cannot start a chat with yourself');
    }

    const friendship = await this.prisma.friend.findFirst({
      where: {
        status: FriendStatus.ACCEPTED,
        OR: [
          { userId, friendId: otherUserId },
          { userId: otherUserId, friendId: userId },
        ],
      },
      select: { id: true },
    });

    if (!friendship) {
      throw new ForbiddenException('You can only message friends');
    }

    const directKey = [userId, otherUserId].sort().join(':');
    const existingChat = await this.prisma.groupChat.upsert({
      where: { directKey },
      create: {
        directKey,
        participants: {
          create: [{ userId }, { userId: otherUserId }],
        },
      },
      update: { isActive: true },
      select: { id: true },
    });

    await Promise.all(
      [userId, otherUserId].map((participantId) =>
        this.prisma.groupChatParticipant.upsert({
          where: {
            chatId_userId: {
              chatId: existingChat.id,
              userId: participantId,
            },
          },
          create: {
            chatId: existingChat.id,
            userId: participantId,
          },
          update: { isDeleted: false },
        }),
      ),
    );

    const chat = await this.prisma.groupChat.findUniqueOrThrow({
      where: { id: existingChat.id },
      include: {
        participants: {
          where: { isDeleted: false },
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
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            senderId: true,
            content: true,
            createdAt: true,
          },
        },
      },
    });

    const currentParticipant = chat.participants.find(
      (participant) => participant.userId === userId,
    );
    const otherParticipant = chat.participants.find(
      (participant) => participant.userId !== userId,
    );
    const lastMessage = chat.messages[0] ?? null;

    return {
      id: chat.id,
      slotId: chat.slotId,
      createdAt: chat.createdAt,
      currentUserId: userId,
      title: otherParticipant?.user.username ?? 'Direct message',
      isActive: chat.isActive,
      participants: chat.participants.map((participant) => participant.user),
      lastMessage:
        lastMessage &&
        lastMessage.createdAt >
          (currentParticipant?.clearedAt ?? new Date(0))
          ? lastMessage
          : null,
    };
  }

  async addParticipant(slotId: string, userId: string) {
    const chat = await this.prisma.groupChat.findUnique({
      where: { slotId },
    });

    if (!chat)
      throw new NotFoundException('Chat not found');

    if (!chat.isActive)
      throw new ConflictException('This chat is closed');

    return this.prisma.groupChatParticipant.upsert({
      where: {
        chatId_userId: {
          chatId: chat.id,
          userId,
        },
      },
      create: {
        chatId: chat.id,
        userId,
      },
      update: {},
    });
  }

  async removeParticipant(slotId: string, userId: string) {
    const chat = await this.prisma.groupChat.findUnique({
      where: { slotId },
    });

    if (!chat)
      throw new NotFoundException('Chat not found');

    const participant = await this.prisma.groupChatParticipant.findUnique({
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

  async closeChat(slotId: string) {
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
    return this.prisma.groupChatParticipant.findUnique({
      where: {
        chatId_userId: {
          chatId,
          userId,
        },
      },
    });
  }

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

  async sendMessage(
    sendMessageDto: SendMessageDto,
    userId: string,
    chatId: string,
  ) {
    const result = await this.prisma.$transaction(async (tx) => {
      const chat = await tx.groupChat.findUnique({
        where: { id: chatId },
        select: {
          directKey: true,
          isActive: true,
          slot: {
            select: {
              title: true,
            },
          },
          participants: {
            where: {
              isDeleted: false,
            },
            select: {
              userId: true,
              user: {
                select: {
                  username: true,
                },
              },
            },
          },
        },
      });

      if (!chat) {
        throw new NotFoundException('Chat not found');
      }

      if (!chat.isActive) {
        throw new ConflictException('This chat is closed');
      }

      const participant = await tx.groupChatParticipant.findUnique({
        where: {
          chatId_userId: {
            chatId,
            userId,
          },
        },
      });

      if (!participant || participant.isDeleted) {
        throw new ForbiddenException(
          'You are not a participant in this chat',
        );
      }

      if (chat.directKey) {
        const otherParticipant = chat.participants.find(
          (chatParticipant) => chatParticipant.userId !== userId,
        );
        const friendship = otherParticipant
          ? await tx.friend.findFirst({
              where: {
                status: FriendStatus.ACCEPTED,
                OR: [
                  { userId, friendId: otherParticipant.userId },
                  { userId: otherParticipant.userId, friendId: userId },
                ],
              },
              select: { id: true },
            })
          : null;

        if (!friendship) {
          throw new ForbiddenException('You can only message friends');
        }
      }

      const attachmentIds = sendMessageDto.attachmentIds ?? [];

      if (!sendMessageDto.content?.trim() && attachmentIds.length === 0) {
        throw new BadRequestException(
          'A message must contain text or an attachment',
        );
      }

      if (attachmentIds.length > 0) {
        const attachments = await tx.uploadedFile.findMany({
          where: {
            id: {
              in: attachmentIds,
            },
            ownerId: userId,
            chatId,
            purpose: 'CHAT',
            messageId: null,
          },
          select: {
            id: true,
          },
        });

        if (
          attachments.length !== attachmentIds.length ||
          new Set(attachmentIds).size !== attachmentIds.length
        ) {
          throw new BadRequestException(
            'One or more attachments are invalid or already used',
          );
        }
      }

      const message = await tx.message.create({
        data: {
          chatId,
          senderId: userId,
          content: sendMessageDto.content?.trim() || null,
          attachments: {
            connect: attachmentIds.map((id) => ({ id })),
          },
        },
        include: {
          attachments: {
            select: {
              id: true,
              originalName: true,
              mimeType: true,
              size: true,
            },
          },
        },
      });

      const participantIds = chat.participants.map(
        (participant) => participant.userId,
      );

      const recipientIds = participantIds.filter(
        (participantId) => participantId !== userId,
      );

      return {
        message,
        participantIds,
        recipientIds,
        chatTitle:
          chat.slot?.title ??
          chat.participants.find((participant) => participant.userId !== userId)
            ?.user.username ??
          'your conversation',
      };
    });

    this.eventEmitter.emit('chat.message.created', {
      participantIds: result.participantIds,
      message: result.message,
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

  async getMessages(
    chatId: string,
    userId: string,
    cursor?: string,
  ) {
    const participant = await this.findChatParticipant(chatId, userId);

    if (!participant || participant.isDeleted) {
      throw new ForbiddenException(
        'You are not a participant in this chat',
      );
    }

    const pageCursor =
      cursor === undefined ? undefined : parseMessageCursor(cursor);

    const messages = await this.prisma.message.findMany({
      where: {
        chatId,
        createdAt: {
          gt: participant.clearedAt ?? new Date(0),
        },
        ...(pageCursor && {
          OR: [
            { createdAt: { lt: pageCursor.createdAt } },
            {
              createdAt: pageCursor.createdAt,
              id: { lt: pageCursor.id },
            },
          ],
        }),
      },
      orderBy: [
        { createdAt: 'desc' },
        { id: 'desc' },
      ],
      take: 51,
      include: {
        attachments: {
          select: {
            id: true,
            originalName: true,
            mimeType: true,
            size: true,
          },
        },
      },
    });

    const hasMore = messages.length > 50;
    const page = messages.slice(0, 50);

    page.reverse();

    const oldestMessage = page[0] ?? null;

    return {
      messages: page,
      nextCursor:
        hasMore && oldestMessage
          ? JSON.stringify({
              createdAt: oldestMessage.createdAt.toISOString(),
              id: oldestMessage.id,
            })
          : null,
      hasMore,
    };
  }

  async getChatDetails(chatId: string, userId: string) {
    const participant = await this.findChatParticipant(chatId, userId);

    if (!participant || participant.isDeleted)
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
          where: {
            isDeleted: false,
          },
          select: {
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

    if (!chat)
      throw new NotFoundException('Chat not found');

    return {
      id: chat.id,
      currentUserId: userId,
      title:
        chat.slot?.title ??
        chat.participants.find((participant) => participant.user.id !== userId)
          ?.user.username ??
        'Direct message',
      isActive: chat.isActive,
      participants: chat.participants.map((p) => p.user),
    };
  }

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
        slotId: true,
        isActive: true,
        createdAt: true,
        slot: {
          select: {
            title: true,
          },
        },
        participants: {
          where: {  isDeleted: false },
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
          slotId: chat.slotId,
          createdAt: chat.createdAt,
          currentUserId: userId,
          title:
            chat.slot?.title ??
            chat.participants.find((participant) => participant.userId !== userId)
              ?.user.username ??
            'Direct message',
          isActive: chat.isActive,
          participants: chat.participants.map(
            (participant) => participant.user,
          ),
          lastMessage:
            lastMessage &&
            lastMessage.createdAt >
              (currentParticipant?.clearedAt ?? new Date(0))
              ? lastMessage
              : null,
        };
      })
      .sort((a, b) => {
        const aDate =
          a.lastMessage?.createdAt.getTime() ?? a.createdAt.getTime();
        const bDate =
          b.lastMessage?.createdAt.getTime() ?? b.createdAt.getTime();

        return bDate - aDate;
      });
  }
}