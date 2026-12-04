import { Injectable } from '@nestjs/common';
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

  async getNotifications(userId: string) {
    return this.prisma.notification.findMany({
      where: {
        userId,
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
    });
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


 //I added a Notification model to Prisma and the database.
 //It stores every notification so users can see notifications even
 //when they are offline.
 
 //Each notification contains:
 //- id: Unique notification identifier.
 //- userId: The user who receives the notification.
 //- actorId: The user who triggered the notification (optional).
 //- type: The category of notification.
 //- action: The operation that triggered it.
 //- title: Short notification heading.
 //- message: Notification description.
 //- data: Optional JSON containing related IDs, such as chatId,
 //  slotId or postId.
 //- isRead: Indicates whether the user has read the notification.
 //- createdAt: When the notification was created.
 
 //NotificationType defines the notification category:
 //FRIEND, SLOT, CHAT, POST, COMMENT, LIKE, PROFILE, SYSTEM.
 
 //NotificationAction defines what happened:
 //CREATED, UPDATED, DELETED, JOINED, LEFT.
 
 //For example:
 //type: NotificationType.FRIEND
 //action: NotificationAction.CREATED

 //HOW TO USE IT
 
 //Import NotificationModule into your module and inject
 //NotificationService into your service.
 
 //After a successful operation, call createNotification() with:
 //- userId: The notification recipient.
 //- actorId: The user who performed the action.
 //- type: Notification category.
 //- action: What happened.
 //- title and message: What the user should see.
 //- data: Optional related resource IDs.
 
 //Example:
 //await this.notificationService.createNotification({
 //  userId: receiverId,
 //  actorId: senderId,
 //  type: NotificationType.FRIEND,
 //  action: NotificationAction.CREATED,
 //  title: 'New friend request',
 //  message: 'Someone sent you a friend request.',
 //});