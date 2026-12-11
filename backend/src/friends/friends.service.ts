import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import {FriendStatus,NotificationAction,NotificationType,Prisma,} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notifications/notification.service';

@Injectable()
export class FriendsService {
  private readonly logger = new Logger(FriendsService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  async sendRequest(senderId: string, receiverId: string) {
    if (senderId === receiverId) {
      throw new BadRequestException('You cannot add yourself');
    }

    const receiver = await this.prisma.user.findUnique({
      where: { id: receiverId },
      select: { id: true },
    });

    if (!receiver) {
      throw new NotFoundException('User not found');
    }

    let request;
    try {
      request = await this.prisma.$transaction(
        async (tx) => {
          const existing = await tx.friend.findFirst({
            where: {
              OR: [
                { userId: senderId, friendId: receiverId },
                { userId: receiverId, friendId: senderId },
              ],
            },
          });

          if (existing) {
            if (existing.status === FriendStatus.ACCEPTED) {
              throw new ConflictException('You are already friends');
            }
            if (existing.userId === senderId) {
              throw new ConflictException('Friend request already sent');
            }
            throw new ConflictException(
              'This user has already sent you a request. Check incoming requests',
            );
          }

          return tx.friend.create({
            data: {
              userId: senderId,
              friendId: receiverId,
              status: FriendStatus.PENDING,
            },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (e) {
      const code = (e as { code?: string }).code;
      // P2034 = two transactions collided, P2002 = unique constraint
      if (code === 'P2034' || code === 'P2002') {
        throw new ConflictException('A friend request already exists');
      }
      throw e;
    }

    const sender = await this.prisma.user.findUniqueOrThrow({
      where: { id: senderId },
      select: { username: true },
    });

    await this.notificationService.createNotification({
      userId: receiverId,
      actorId: senderId,
      type: NotificationType.FRIEND,
      action: NotificationAction.CREATED,
      title: 'New friend request',
      message: `${sender.username} sent you a friend request.`,
      data: {
        friendRequestId: request.id,
        senderId,
      },
    });

    return request;
  }

  async getFriends(userId: string) {
    const userSelect = {
      id: true,
      username: true,
      firstname: true,
      lastname: true,
      avatarUrl: true,
      bio: true,
    };

    const rows = await this.prisma.friend.findMany({
      where: {
        status: FriendStatus.ACCEPTED,
        OR: [{ userId }, { friendId: userId }],
      },
      include: {
        user: { select: userSelect },
        friend: { select: userSelect },
      },
      orderBy: { updatedAt: 'desc' },
    });

    // return the other person, whichever side I am on
    return rows.map((row) => (row.userId === userId ? row.friend : row.user));
  }


  private async notifyFriendEvent(
    recipientId: string,
    actorId: string,
    action: NotificationAction,
    title: string,
    messageForActor: (username: string) => string,
    data?: Prisma.InputJsonValue,
  ) {
    try {
      const actor = await this.prisma.user.findUniqueOrThrow({
        where: { id: actorId },
        select: { username: true },
      });

      await this.notificationService.createNotification({
        userId: recipientId,
        actorId,
        type: NotificationType.FRIEND,
        action,
        title,
        message: messageForActor(actor.username),
        data,
      });
    } catch (error) {
      this.logger.error(
        `Failed to create ${title.toLowerCase()} notification`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async removeFriend(userId: string, otherUserId: string) {
    if (userId === otherUserId) {
      throw new BadRequestException('You cannot remove yourself');
    }

    const { count } = await this.prisma.friend.deleteMany({
      where: {
        status: FriendStatus.ACCEPTED,
        OR: [
          { userId, friendId: otherUserId },
          { userId: otherUserId, friendId: userId },
        ],
      },
    });

    if (count === 0) {
      throw new NotFoundException('Friend not found');
    }


    await this.notifyFriendEvent(
      otherUserId,
      userId,
      NotificationAction.DELETED,
      'Friend removed',
      (username) => `${username} removed you from their friends list.`,
    );

    return { message: 'Friend removed' };
  }

  async getIncomingRequests(userId: string) {
    return this.prisma.friend.findMany({
      where: {
        friendId: userId,
        status: FriendStatus.PENDING,
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            firstname: true,
            lastname: true,
            avatarUrl: true,
            bio: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async acceptRequest(requestId: string, userId: string) {
    const request = await this.prisma.friend.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Friend request not found');
    }

    if (request.friendId !== userId) {
      throw new ForbiddenException(
        'You cannot accept a request sent to another user',
      );
    }

    if (request.status !== FriendStatus.PENDING) {
      throw new BadRequestException('This request is not pending');
    }

    const acceptedRequest = await this.prisma.friend.update({
      where: { id: requestId },
      data: { status: FriendStatus.ACCEPTED },
    });

    await this.notifyFriendEvent(
      request.userId,
      userId,
      NotificationAction.UPDATED,
      'Friend request accepted',
      (username) => `${username} accepted your friend request.`,
      {
        friendRequestId: requestId,
        friendId: userId,
      },
    );

    return acceptedRequest;
  }

  async rejectRequest(requestId: string, userId: string) {
    const request = await this.prisma.friend.findUnique({
      where: { id: requestId },
    });

    if (!request) {
      throw new NotFoundException('Friend request not found');
    }

    if (request.friendId !== userId) {
      throw new ForbiddenException(
        'You cannot reject a request sent to another user',
      );
    }

    if (request.status !== FriendStatus.PENDING) {
      throw new BadRequestException('This request is not pending');
    }
    
    const declinedRequest = await this.prisma.friend.delete({
      where: { id: requestId },
    });

    await this.notifyFriendEvent(
      request.userId,
      userId,
      NotificationAction.DELETED,
      'Friend request declined',
      (username) => `${username} declined your friend request.`,
      { friendRequestId: requestId, senderId: request.userId },
    );

    return declinedRequest;
  }

  async cancelRequest(senderId: string, receiverId: string) {
    const request = await this.prisma.friend.findFirst({
      where: {
        userId: senderId,
        friendId: receiverId,
        status: FriendStatus.PENDING,
      },
    });

    if (!request) {
      throw new NotFoundException('Pending friend request not found');
    }

    return this.prisma.friend.delete({
      where: { id: request.id },
    });
  }
}