import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { FriendStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class FriendsService {
  constructor(private readonly prisma: PrismaService) {}

  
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

    const existing = await this.prisma.friend.findFirst({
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

      if (existing.status === FriendStatus.BLOCKED) {
        throw new ConflictException('This relationship is blocked');
      }

      if (existing.userId === senderId) {
        throw new ConflictException('Friend request already sent');
      }

      throw new ConflictException(
        'This user has already sent you a request. Check incoming requests',
      );
    }

    return this.prisma.friend.create({
      data: {
        userId: senderId,
        friendId: receiverId,
        status: FriendStatus.PENDING,
      },
    });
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

    return this.prisma.friend.update({
      where: { id: requestId },
      data: { status: FriendStatus.ACCEPTED },
    });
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

    return this.prisma.friend.delete({
      where: { id: requestId },
    });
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



// {
//   "username": "oum",
//   "email": "discover.test@example.com",
//   "password": "password123",
//    "interests": ["Music"]

// }

// {
//   "username": "friend_test_b",
//   "email": "friend.b@test.com",
//   "password": "FriendTest123!",
//   "interests": ["Music", "Sports"]
// }