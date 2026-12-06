import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class UserContextService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async getUserContext(userId: string): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        username: true,
        bio: true,
        interests: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const interests = user.interests.map(
      (interest) => interest.name,
    );

    return `
      User profile:
      - Username: ${user.username}
      - Bio: ${user.bio ?? 'Not provided'}
      - Interests: ${
        interests.length > 0 ? interests.join(', ') : 'Not provided'
      }
    `.trim();
  }

  async getSocialContext(userId: string) {
    const empty = {
      openSlots: [],
      userInterests: [],
    };

    const me = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        interests: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!me) {
      return empty;
    }

    const userInterests = me.interests.map((interest) =>
      interest.name.trim(),
    );

    const now = new Date();

    const friendships = await this.prisma.friend.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [{ userId }, { friendId: userId }],
      },
      select: {
        userId: true,
        friendId: true,
      },
    });

    const friendIds = friendships.map((friendship) =>
      friendship.userId === userId
        ? friendship.friendId
        : friendship.userId,
    );

    if (friendIds.length === 0) {
      return {
        ...empty,
        userInterests,
      };
    }

    const slotRows = await this.prisma.slot.findMany({
      where: {
        hostId: {
          in: friendIds, // match one of the friends
        },
        status: 'OPEN',
        expiresAt: {
          gt: now,  //greater than
        },
        participants: {
          none: {
            userId, // my user shoudnt be a prticipant
          },
        },
      },
      select: {
        id: true,
        title: true,
        locationName: true,
        capacityTarget: true,
        expiresAt: true,
        host: {
          select: {
            username: true,
          },
        },
        _count: {
          select: {
            participants: true,
          },
        },
      },
      orderBy: {
        expiresAt: 'asc', //ascending order (slots expiring soonest appear first)
      },
      take: 50,
    });

    const openSlots = slotRows
      .map((slot) => {
        const spotsLeft = Math.max(
          0,
          slot.capacityTarget - slot._count.participants,
        );

        return {
          id: slot.id,
          title: slot.title,
          location: slot.locationName,
          hostName: slot.host.username,
          spotsLeft,
          expiresAt: slot.expiresAt,
        };
      })
      .filter((slot) => slot.spotsLeft > 0);

    return {
      userInterests,
      openSlots,
    };
  }
}

