import { Injectable, BadRequestException, NotFoundException,} from '@nestjs/common';
import { Prisma, NotificationAction, NotificationType } from '@prisma/client';
import { isUUID } from 'class-validator';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service.js';

type CreateNotificationInput = {
  title: string;
  userId: string;
  actorId?: string;
  type: NotificationType;
  action: NotificationAction;
  message: string;
  data?: Prisma.InputJsonValue;
};

type NotificationCursor = {
  createdAt: Date;
  id: string;
};

const NOTIFICATIONS_PAGE_SIZE = 50;

function parseNotificationCursor(value: string): NotificationCursor {
  let parsed: unknown;

  try {
    parsed = JSON.parse(value);
  } catch {
    throw new BadRequestException('Invalid notification cursor');
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    Array.isArray(parsed)
  ) {
    throw new BadRequestException('Invalid notification cursor');
  }

  const cursor = parsed as Record<string, unknown>;

  if (
    typeof cursor.createdAt !== 'string' ||
    typeof cursor.id !== 'string' ||
    !isUUID(cursor.id)
  ) {
    throw new BadRequestException('Invalid notification cursor');
  }

  const createdAt = new Date(cursor.createdAt);

  if (Number.isNaN(createdAt.getTime())) {
    throw new BadRequestException('Invalid notification cursor');
  }

  return { createdAt, id: cursor.id };
}

@Injectable()
export class NotificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async createNotification(input: CreateNotificationInput) {
    const notification = await this.prisma.notification.create({
      data: {
        userId: input.userId,
        actorId: input.actorId,
        type: input.type,
        action: input.action,
        title: input.title,
        message: input.message,
        data: input.data,
      },
      include: {
        actor: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
          },
        },
      },
    });

    this.eventEmitter.emit('notification.created', {
      userId: input.userId,
      notification,
    });

    return notification;
  }

  async getNotifications(userId: string, before?: string) {
    const pageCursor =
      before === undefined
        ? undefined
        : parseNotificationCursor(before);

    const [
      fetchedNotifications,
      unreadNotificationCount,
      unreadChatCount,
      unreadChatNotifications,
    ] = await Promise.all([
      this.prisma.notification.findMany({
        where: {
          userId,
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
        include: {
          actor: {
            select: {
              id: true,
              username: true,
              avatarUrl: true,
            },
          },
        },
        orderBy: [
          { createdAt: 'desc' },
          { id: 'desc' },
        ],
        take: NOTIFICATIONS_PAGE_SIZE + 1,
      }),

      this.prisma.notification.count({
        where: {
          userId,
          isRead: false,
          type: { not: NotificationType.CHAT },
        },
      }),

      this.prisma.notification.count({
        where: {
          userId,
          isRead: false,
          type: NotificationType.CHAT,
        },
      }),

      this.prisma.notification.findMany({
        where: {
          userId,
          isRead: false,
          type: NotificationType.CHAT,
        },
        select: {
          data: true,
        },
      }),
    ]);

    const hasMore =
      fetchedNotifications.length > NOTIFICATIONS_PAGE_SIZE;

    const notifications = fetchedNotifications.slice(
      0,
      NOTIFICATIONS_PAGE_SIZE,
    );

    const oldestNotification =
      notifications[notifications.length - 1];

    const unreadByChat: Record<string, number> = {};

    for (const notification of unreadChatNotifications) {
      const data = notification.data;

      if (
        typeof data === 'object' &&
        data !== null &&
        !Array.isArray(data) &&
        'chatId' in data &&
        typeof data.chatId === 'string'
      ) {
        unreadByChat[data.chatId] =
          (unreadByChat[data.chatId] ?? 0) + 1;
      }
    }

    return {
      notifications,
      hasMore,
      nextCursor:
        hasMore && oldestNotification
          ? JSON.stringify({
              createdAt: oldestNotification.createdAt.toISOString(),
              id: oldestNotification.id,
            })
          : null,
      unreadNotificationCount,
      unreadChatCount,
      unreadByChat,
    };
  }

  async markAsRead(notificationId: string, userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: {
        id: notificationId,
        userId,
        isRead: false,
      },
      data: {
        isRead: true,
      },
    });

    if (result.count === 0) {
      const notification = await this.prisma.notification.findFirst({
        where: {
          id: notificationId,
          userId,
        },
        select: {
          id: true,
        },
      });

      if (!notification) {
        throw new NotFoundException('Notification not found');
      }
    }

    return result;
  }

  async markChatAsRead(chatId: string, userId: string) {
    return this.prisma.notification.updateMany({
      where: {
        userId,
        type: NotificationType.CHAT,
        isRead: false,
        data: {
          path: ['chatId'],
          equals: chatId,
        },
      },
      data: {
        isRead: true,
      },
    });
  }

  async markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: {
        userId,
        isRead: false,
      },
      data: {
        isRead: true,
      },
    });
  }
}