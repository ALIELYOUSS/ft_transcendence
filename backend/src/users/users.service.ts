import {Injectable, NotFoundException, ForbiddenException,} from '@nestjs/common';
import { FriendStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { SearchUsersDto } from './dto/search-users.dto';

const NEARBY_DISTANCE_KM = 100;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  private parseLocation(location: string | null) {
    if (!location) {
      return null;
    }

    const parts = location.split(',');

    if (parts.length !== 2) {
      return null;
    }

    const city = parts[0].trim().toLowerCase();
    const country = parts[1].trim().toLowerCase();

    if (!city || !country) {
      return null;
    }

    return { city, country };
  }

  private calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const earthRadius = 6371;

    const toRadians = (degrees: number) => {
      return (degrees * Math.PI) / 180;
    };

    const latitudeDifference = toRadians(lat2 - lat1);
    const longitudeDifference = toRadians(lon2 - lon1);

    const a =
      Math.sin(latitudeDifference / 2) ** 2 +
      Math.cos(toRadians(lat1)) *
        Math.cos(toRadians(lat2)) *
        Math.sin(longitudeDifference / 2) ** 2;

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return earthRadius * c;
  }

  async discover(userId: string, query: SearchUsersDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const empty = {
      data: [],
      meta: { total: 0, page, limit, totalPages: 0 },
    };
    const currentUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        location: true,
        latitude: true,
        longitude: true,
        interests: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!currentUser) {
      return empty;
    }

    const currentLocation = this.parseLocation(currentUser.location);

    if (!currentLocation || currentUser.interests.length === 0) {
      return empty;
    }

    const interestNames = currentUser.interests.map(
      (interest) => interest.name,
    );

    const relations = await this.prisma.friend.findMany({
      where: {
        OR: [{ userId }, { friendId: userId }],
      },
      select: {
        userId: true,
        friendId: true,
        status: true,
      },
    });


    const blocks = await this.prisma.block.findMany({
      where: {
        OR: [
          { blockerId: userId },
          { blockedId: userId },
        ],
      },
      select: {
        blockerId: true,
        blockedId: true,
      },
    });

    const relationByOtherUserId = new Map<
      string,
      'PENDING_SENT' | 'PENDING_RECEIVED' | 'ACCEPTED' | 'BLOCKED'
    >();

    for (const rel of relations) {
      const otherId = rel.userId === userId ? rel.friendId : rel.userId;

      if (rel.status === FriendStatus.ACCEPTED) {
        relationByOtherUserId.set(otherId, 'ACCEPTED');
      } else if (rel.status === FriendStatus.PENDING) {
        relationByOtherUserId.set(
          otherId,
          rel.userId === userId ? 'PENDING_SENT' : 'PENDING_RECEIVED',
        );
      }
    }

    for (const block of blocks) {
      const otherId =
        block.blockerId === userId
          ? block.blockedId
          : block.blockerId;

      relationByOtherUserId.set(otherId, 'BLOCKED');
    }

    
    const filterInterests = query.interests?.length
      ? query.interests.filter((name) => interestNames.includes(name))
      : interestNames;

    if (filterInterests.length === 0) {
      return empty;
    }

    const where: Prisma.UserWhereInput = {
      id: { not: userId },
      location: { not: null },
      interests: { some: { name: { in: filterInterests } } },
      ...(query.q && {
        OR: [
          { username: { contains: query.q, mode: 'insensitive' } },
          { bio: { contains: query.q, mode: 'insensitive' } },
        ],
      }),
    };

    const candidates = await this.prisma.user.findMany({
      where,
      select: {
        id: true,
        username: true,
        bio: true,
        avatarUrl: true,
        location: true,
        latitude: true,
        longitude: true,
        settings: {
          select: {
            profileVisibility: true,
          },
        },
        interests: {
          select: {
            name: true,
          },
        },
      },
    });

    const results = [];

    for (const candidate of candidates) {
      const candidateLocation = this.parseLocation(candidate.location);
      const friendStatus = relationByOtherUserId.get(candidate.id);

      if (friendStatus === 'BLOCKED') {
        continue;
      }

      const profileVisibility =
        candidate.settings?.profileVisibility ?? 'EVERYONE';

      if (profileVisibility === 'PRIVATE') {
        continue;
      }

      if (
        profileVisibility === 'FRIENDS' &&
        friendStatus !== 'ACCEPTED'
      ) {
        continue;
      }

      if (!candidateLocation) {
        continue;
      }

      if (candidateLocation.country !== currentLocation.country) {
        continue;
      }

      const sharedInterests = candidate.interests
        .map((interest) => interest.name)
        .filter((name) => interestNames.includes(name));

      if (sharedInterests.length === 0) {
        continue;
      }

      let locationPriority = 2;

      if (candidateLocation.city === currentLocation.city) {
        locationPriority = 0;
      } else if (
        currentUser.latitude !== null &&
        currentUser.longitude !== null &&
        candidate.latitude !== null &&
        candidate.longitude !== null
      ) {
        const distance = this.calculateDistance(
          currentUser.latitude,
          currentUser.longitude,
          candidate.latitude,
          candidate.longitude,
        );

        if (distance <= NEARBY_DISTANCE_KM) {
          locationPriority = 1;
        }
      }

      results.push({
        id: candidate.id,
        username: candidate.username,
        bio: candidate.bio,
        avatarUrl: candidate.avatarUrl,
        location: candidate.location,
        interests: candidate.interests.map((interest) => interest.name),
        sharedInterests,
        sharedInterestsCount: sharedInterests.length,
        locationPriority,
        friendStatus: friendStatus ?? 'NONE',
      });
    }

    const direction = query.order === 'desc' ? -1 : 1;

    if (query.sort === 'username') {
      results.sort(
        (a, b) => direction * a.username.localeCompare(b.username),
      );
    } else {
      results.sort((a, b) => {
        if (a.locationPriority !== b.locationPriority) {
          return a.locationPriority - b.locationPriority;
        }

        return b.sharedInterestsCount - a.sharedInterestsCount;
      });
    }

    const total = results.length;
    const data = results.slice((page - 1) * limit, page * limit);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getPublicProfile(userId: string, currentUserId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        firstname: true,
        lastname: true,
        bio: true,
        location: true,
        website: true,
        avatarUrl: true,
        interests: {
          select: {
            name: true,
          },
        },
        settings: {
          select: {
            profileVisibility: true,
          },
        },
        _count: {
          select: {
            posts: true,
            hostedSlots: true,
            friends: true,
            friendOf: true,
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isSelf = userId === currentUserId;
    if (!isSelf) {
      const blocked = await this.prisma.block.findFirst({
        where: {
          OR: [
            {
              blockerId: currentUserId,
              blockedId: userId,
            },
            {
              blockerId: userId,
              blockedId: currentUserId,
            },
          ],
        },
      });

      if (blocked) {
        throw new ForbiddenException('You cannot view this profile');
      }
    }
    const relations = isSelf
      ? []
      : await this.prisma.friend.findMany({
          where: {
            OR: [
              {
                userId: currentUserId,
                friendId: userId,
              },
              {
                userId,
                friendId: currentUserId,
              },
            ],
            status: {
              in: [FriendStatus.PENDING, FriendStatus.ACCEPTED],
            },
          },
          select: {
            userId: true,
            friendId: true,
            status: true,
          },
        });
    const acceptedFriend = relations.some(
      (relation) => relation.status === FriendStatus.ACCEPTED,
    );

    const sentRequest = relations.some(
      (relation) =>
        relation.status === FriendStatus.PENDING &&
        relation.userId === currentUserId,
    );

    const receivedRequest = relations.some(
      (relation) =>
        relation.status === FriendStatus.PENDING &&
        relation.userId === userId,
    );

    const friendStatus = isSelf
      ? 'NONE'
      : acceptedFriend
        ? 'ACCEPTED'
        : sentRequest
          ? 'PENDING_SENT'
          : receivedRequest
            ? 'PENDING_RECEIVED'
            : 'NONE';

    const profileVisibility =
      user.settings?.profileVisibility ?? 'EVERYONE';

    const canViewContent =
      isSelf ||
      profileVisibility === 'EVERYONE' ||
      (profileVisibility === 'FRIENDS' && acceptedFriend);

    if (!canViewContent) {
      return {
        id: user.id,
        username: user.username,
        avatarUrl: user.avatarUrl,
        profileVisibility,
        friendStatus,
        isSelf,
        canViewContent: false,
      };
    }

    return {
      id: user.id,
      username: user.username,
      firstname: user.firstname,
      lastname: user.lastname,
      bio: user.bio,
      location: user.location,
      website: user.website,
      avatarUrl: user.avatarUrl,
      interests: user.interests.map((interest) => interest.name),
      _count: user._count,
      profileVisibility,
      friendStatus,
      isSelf,
      canViewContent,
    };
  }
}