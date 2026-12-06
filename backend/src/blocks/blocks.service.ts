import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BlocksService {
  constructor(private readonly prisma: PrismaService) {}

  async getHiddenUserIds(userId: string): Promise<string[]> {
    const blocks = await this.prisma.block.findMany({
      where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
      select: { blockerId: true, blockedId: true },
    });

    return blocks.map((b) =>
      b.blockerId === userId ? b.blockedId : b.blockerId,
    );
  }

  // throws 404 if userId and any of otherUserIds block each other
  async assertNotBlocked(
    userId: string,
    otherUserIds: string[],
    message = 'Not found',
  ) {
    const others = otherUserIds.filter((id) => id !== userId);
    if (others.length === 0) return;

    const hidden = await this.getHiddenUserIds(userId);

    if (others.some((id) => hidden.includes(id))) {
      throw new NotFoundException(message);
    }
  }
}
