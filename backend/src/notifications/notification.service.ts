import { Injectable, BadRequestException, Logger, NotFoundException,} from '@nestjs/common';
import { FriendStatus, NotificationAction, NotificationType, Prisma, ProfileVisibility,
} from '@prisma/client';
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
  private readonly logger = new Logger(NotificationService.name);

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

  async notifyAcceptedFriends(
    actorId: string,
    input: Omit<CreateNotificationInput, 'userId' | 'actorId' | 'message'>,
    messageForActor: (username: string) => string,
  ) {
    try {
      const actor = await this.prisma.user.findUnique({
        where: { id: actorId },
        select: {
          username: true,
          settings: { select: { profileVisibility: true } },
        },
      });

      if (!actor) {
        throw new Error(`Notification actor ${actorId} was not found`);
      }

      if (actor.settings?.profileVisibility === ProfileVisibility.PRIVATE) {
        return;
      }

      const friendships = await this.prisma.friend.findMany({
        where: {
          status: FriendStatus.ACCEPTED,
          OR: [{ userId: actorId }, { friendId: actorId }],
        },
        select: { userId: true, friendId: true },
      });
      const recipients = [
        ...new Set(
          friendships.map((friendship) =>
            friendship.userId === actorId ? friendship.friendId : friendship.userId,
          ),
        ),
      ];

      const results = await Promise.allSettled(
        recipients.map((userId) =>
          this.createNotification({
            ...input,
            userId,
            actorId,
            message: messageForActor(actor.username),
          }),
        ),
      );
      for (const result of results) {
        if (result.status === 'rejected') {
          this.logger.error(
            `Failed to create ${input.type} ${input.action} notification`,
            result.reason instanceof Error
              ? result.reason.stack
              : String(result.reason),
          );
        }
      }
    } catch (error) {
      this.logger.error(
        `Failed to notify friends about ${input.type} ${input.action}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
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