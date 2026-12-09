import { Injectable, BadRequestException } from '@nestjs/common';
import { Prisma, NotificationAction, NotificationType } from '@prisma/client';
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

const NOTIFICATIONS_PAGE_SIZE = 50;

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
    let cursorDate: Date | undefined;

    if (before !== undefined) {
      cursorDate = new Date(before);

      if (Number.isNaN(cursorDate.getTime())) {
        throw new BadRequestException(
          'Invalid notification cursor',
        );
      }
    }

    const fetchedNotifications =
      await this.prisma.notification.findMany({
        where: {
          userId,
          ...(cursorDate && {
            createdAt: {
              lt: cursorDate,
            },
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
        orderBy: {
          createdAt: 'desc',
        },
        take: NOTIFICATIONS_PAGE_SIZE + 1,
      });

    const hasMore =
      fetchedNotifications.length > NOTIFICATIONS_PAGE_SIZE;

    const notifications = fetchedNotifications.slice(
      0,
      NOTIFICATIONS_PAGE_SIZE,
    );

    const oldestNotification =
      notifications[notifications.length - 1];

    return {
      notifications,
      hasMore,
      nextCursor: oldestNotification
        ? oldestNotification.createdAt.toISOString()
        : null,
    };
  }

  async markAsRead(notificationId: string, userId: string) {
    return this.prisma.notification.updateMany({
      where: {
        id: notificationId,
        userId,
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
