import {Injectable, NotFoundException} from '@nestjs/common';
import { FriendStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { SearchUsersDto } from './dto/search-users.dto';


@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}


  async discover(userId: string, query: SearchUsersDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const empty = {
      data: [],
      meta: { total: 0, page, limit, totalPages: 0 },
    };
    const currentUser = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {interests: {select: { name: true,},},},
    });

    if (!currentUser ||  currentUser.interests.length === 0) {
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

    const relationByOtherUserId = new Map<
      string,
      'PENDING_SENT' | 'PENDING_RECEIVED' | 'ACCEPTED'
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
    
    const filterInterests = query.interests?.length
      ? query.interests.filter((name) => interestNames.includes(name))
      : interestNames;

    if (filterInterests.length === 0) {
      return empty;
    }

    const where: Prisma.UserWhereInput = {
      id: { not: userId },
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
        settings: {
          select: {
            profileVisibility: true,
          },
        },
        interests: {select: { name: true,},},
      },
    });

    const results = [];

    for (const candidate of candidates) {
      const friendStatus = relationByOtherUserId.get(candidate.id);

      const profileVisibility =
        candidate.settings?.profileVisibility ?? 'EVERYONE';

      if (profileVisibility === 'PRIVATE') continue;
      if (profileVisibility === 'FRIENDS' && friendStatus !== 'ACCEPTED') {
        continue;
      }

      const sharedInterests = candidate.interests
        .map((interest) => interest.name)
        .filter((name) => interestNames.includes(name));

      if (sharedInterests.length === 0) {
        continue;
      }

      results.push({
        id: candidate.id,
        username: candidate.username,
        bio: candidate.bio,
        avatarUrl: candidate.avatarUrl,
        interests: candidate.interests.map((interest) => interest.name),
        sharedInterests,
        sharedInterestsCount: sharedInterests.length,
        friendStatus: friendStatus ?? 'NONE',
      });
    }

    const direction = query.order === 'desc' ? -1 : 1;

     if (query.sort === 'username') {
    results.sort((a, b) => direction * a.username.localeCompare(b.username));
  } else {
    results.sort(
      (a, b) =>
        b.sharedInterestsCount - a.sharedInterestsCount ||
        a.username.localeCompare(b.username),
    );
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
            friends: { where: { status: FriendStatus.ACCEPTED } },
            friendOf: { where: { status: FriendStatus.ACCEPTED } },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const isSelf = userId === currentUserId;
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