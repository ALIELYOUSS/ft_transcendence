<<<<<<< HEAD
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { LocationService } from '../location/location.service.js';
=======

import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0

@Injectable()
export class UserContextService {
  constructor(
    private readonly prisma: PrismaService,
<<<<<<< HEAD
    private readonly locationService: LocationService,
=======
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
  ) {}

  async getUserContext(userId: string): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        username: true,
        bio: true,
        latitude: true,
        longitude: true,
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

<<<<<<< HEAD
    let location = 'Unknown';

    if (user.latitude !== null && user.longitude !== null) {
      location = await this.locationService.getCityFromCoordinates(
        user.latitude,
        user.longitude,
      );
    }

=======
>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
    return `
      User profile:
      - Username: ${user.username}
      - Bio: ${user.bio ?? 'Not provided'}
<<<<<<< HEAD
      - Interests: ${interests.length > 0 ? interests.join(', ') : 'Not provided'}
      - Location: ${location}
          `.trim();
  }
}
=======
      - Interests: ${
        interests.length > 0 ? interests.join(', ') : 'Not provided'
      }
    `.trim();
  }

  async getSocialContext(userId: string) {
    const empty = {
      friends: [],
      openSlots: [],
      mySlots: [],
      topFriendInterests: [],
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
          in: friendIds,
        },
        status: 'OPEN',
        expiresAt: {
          gt: now,
        },
        participants: {
          none: {
            userId,
          },
        },
      },
      select: {
        id: true,
        title: true,
        location: true,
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
        expiresAt: 'asc',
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
          location: slot.location,
          hostName: slot.host.username,
          spotsLeft,
          expiresAt: slot.expiresAt,

          distanceKm: null,
        };
      })
      .filter((slot) => slot.spotsLeft > 0);

    return {
      ...empty,
      userInterests,
      openSlots,
    };
  }
}

>>>>>>> 7fb40e0350efaec2a2b10379fb29817c15bb25b0
