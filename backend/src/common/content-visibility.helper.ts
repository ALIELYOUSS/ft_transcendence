import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FriendStatus, Prisma, ProfileVisibility } from '@prisma/client';

type VisibilityPrismaClient = {
  user: Prisma.TransactionClient['user'];
  friend: Prisma.TransactionClient['friend'];
};

export async function assertCanAccessOwnerContent(
  prisma: VisibilityPrismaClient,
  ownerId: string,
  viewerId: string,
): Promise<void> {
  if (ownerId === viewerId) {
    return;
  }

  const owner = await prisma.user.findUnique({
    where: { id: ownerId },
    select: {
      settings: {
        select: {
          profileVisibility: true,
        },
      },
    },
  });

  if (!owner) {
    throw new NotFoundException('User not found');
  }

  const visibility =
    owner.settings?.profileVisibility ?? ProfileVisibility.EVERYONE;

  if (visibility === ProfileVisibility.PRIVATE) {
    throw new ForbiddenException('You cannot access this content');
  }

  if (visibility === ProfileVisibility.FRIENDS) {
    const acceptedFriend = await prisma.friend.findFirst({
      where: {
        status: FriendStatus.ACCEPTED,
        OR: [
          { userId: viewerId, friendId: ownerId },
          { userId: ownerId, friendId: viewerId },
        ],
      },
      select: { id: true },
    });

    if (!acceptedFriend) {
      throw new ForbiddenException('You cannot access this content');
    }
  }
}