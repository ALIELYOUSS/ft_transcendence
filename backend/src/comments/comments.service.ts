import {Injectable,NotFoundException,BadRequestException,} from '@nestjs/common';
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

    const userSelect = {
      select: { id: true, username: true, avatarUrl: true },
    };

    const where = {
      postId,
      parentId: null,
      userId: { notIn: hiddenIds },
    };

    const [total, data] = await this.prisma.$transaction([
      this.prisma.comment.count({ where }),
      this.prisma.comment.findMany({
        where,
        include: {
          user: userSelect,
          replies: {
            where: { userId: { notIn: hiddenIds } },
            include: { user: userSelect },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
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
    parentId?: string,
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

    let parentUserId: string | undefined;

    if (parentId) {
      const parent = await this.prisma.comment.findUnique({
        where: { id: parentId },
      });

      if (!parent || parent.postId !== postId) {
        throw new BadRequestException(
          'Parent comment does not belong to this post',
        );
      }

      // blocked users cannot reply to the comment
      await this.blocksService.assertNotBlocked(
        userId,
        [parent.userId],
        'Comment not found',
      );

      parentUserId = parent.userId;
    }

    const createdComment = await this.prisma.comment.create({
      data: {
        content: content.trim(),
        postId,
        userId,
        parentId: parentId || null,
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

    const recipientId = parentId ? parentUserId : post.userId;

    if (recipientId && recipientId !== userId) {
      const actor = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { username: true },
      });
    
      const actorName = actor?.username ?? 'A user';
    
      await this.notificationService.createNotification({
        userId: recipientId,
        actorId: userId,
        type: NotificationType.COMMENT,
        action: NotificationAction.CREATED,
        title: parentId ? 'New reply' : 'New comment',
        message: parentId
          ? `${actorName} replied to your comment.`
          : `${actorName} commented on your post.`,
        data: {
          postId,
          commentId: createdComment.id,
          parentId: parentId || null,
        },
      });
    }
    return createdComment;
  }
}