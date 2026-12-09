import {Injectable,NotFoundException,} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationAction, NotificationType } from '@prisma/client';
import { NotificationService } from '../notifications/notification.service';
import { BlocksService } from '../blocks/blocks.service';
import { ListCommentsDto } from './dto/list-comments.dto';

@Injectable()
export class CommentsService {
  constructor(
    private prisma: PrismaService,
    private readonly notificationService: NotificationService,
    private readonly blocksService: BlocksService,
  ) {}

  async findAll(postId: string, userId: string, query: ListCommentsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });

    const hiddenIds = await this.blocksService.getHiddenUserIds(userId);

    if (!post || hiddenIds.includes(post.userId)) {
      throw new NotFoundException('Post not found');
    }

    const where = {
      postId,
      userId: { notIn: hiddenIds },
    };

    const [total, data] = await this.prisma.$transaction([
      this.prisma.comment.count({ where }),
      this.prisma.comment.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              username: true,
              avatarUrl: true,
            },
          },
        },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async create(
    postId: string,
    content: string,
    userId: string,
  ) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    // blocked users cannot comment on the post
    await this.blocksService.assertNotBlocked(
      userId,
      [post.userId],
      'Post not found',
    );

    const createdComment = await this.prisma.comment.create({
      data: {
        content: content.trim(),
        postId,
        userId,
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
          },
        },
      },
    });

    if (post.userId !== userId) {
      await this.notificationService.createNotification({
        userId: post.userId,
        actorId: userId,
        type: NotificationType.COMMENT,
        action: NotificationAction.CREATED,
        title: 'New comment',
        message: 'Someone commented on your post.',
        data: {
          postId,
          commentId: createdComment.id,
        },
      });
    }

    return createdComment;
  }
}