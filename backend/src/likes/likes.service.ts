import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationAction, NotificationType } from '@prisma/client';
import { NotificationService } from '../notifications/notification.service';
import { BlocksService } from '../blocks/blocks.service';

@Injectable()
export class LikesService {
  constructor(
    private prisma: PrismaService,
    private readonly notificationService: NotificationService,
    private readonly blocksService: BlocksService,
  ) {}

  async findAll(postId: string, userId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    const count = await this.prisma.like.count({
      where: { postId },
    });

    const userLike = await this.prisma.like.findUnique({
      where: { userId_postId: { userId, postId } },
    });

    return {
      count,
      isLiked: !!userLike,
    };
  }

  async create(postId: string, userId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    // blocked users cannot like the post
    await this.blocksService.assertNotBlocked(
      userId,
      [post.userId],
      'Post not found',
    );

    const existingLike = await this.prisma.like.findUnique({
      where: { userId_postId: { userId, postId } },
    });

    const like = await this.prisma.like.upsert({
      where: { userId_postId: { userId, postId } },
      update: {},
      create: { userId, postId },
      include: {
        user: {
          select: { id: true, username: true, avatarUrl: true },
        },
      },
    });

    if (!existingLike && post.userId !== userId) {
      const actor = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { username: true },
      });
    
      const actorName = actor?.username ?? 'A user';
      await this.notificationService.createNotification({
        userId: post.userId,
        actorId: userId,
        type: NotificationType.LIKE,
        action: NotificationAction.CREATED,
        title: 'New like',
        message: `${actorName} liked your post.`,
        data: {
          postId,
          likeId: like.id,
        },
      });
    }

    return like;
  }

  async remove(postId: string, userId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    await this.prisma.like.deleteMany({
      where: { userId, postId },
    });

    const count = await this.prisma.like.count({
      where: { postId },
    });

    return {
      message: 'Like removed successfully',
      isLiked: false,
      count,
    };
  }

  async findCommentLikes(commentId: string, userId: string) {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
    });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    const count = await this.prisma.commentLike.count({
      where: { commentId },
    });

    const userLike = await this.prisma.commentLike.findUnique({
      where: { userId_commentId: { userId, commentId } },
    });

    return {
      count,
      isLiked: !!userLike,
    };
  }

  async createCommentLike(commentId: string, userId: string) {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
      include: { post: { select: { userId: true } } },
    });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    const existingLike = await this.prisma.commentLike.findUnique({
      where: { userId_commentId: { userId, commentId } },
    });

    if (existingLike) {
      // unliking is always allowed, even if a block was created later
      await this.prisma.commentLike.delete({
        where: { userId_commentId: { userId, commentId } },
      });
    } else {
      // blocked users cannot like the comment (or a comment on a post they cannot see)
      await this.blocksService.assertNotBlocked(
        userId,
        [comment.userId, comment.post.userId],
        'Comment not found',
      );

      await this.prisma.commentLike.create({
        data: { userId, commentId },
      });
      if (comment.userId !== userId) {
        const actor = await this.prisma.user.findUnique({
          where: { id: userId },
          select: { username: true },
        });
      
        const actorName = actor?.username ?? 'A user';
      
        await this.notificationService.createNotification({
          userId: comment.userId,
          actorId: userId,
          type: NotificationType.LIKE,
          action: NotificationAction.CREATED,
          title: 'New comment like',
          message: `${actorName} liked your comment.`,
          data: {
            commentId,
            postId: comment.postId,
          },
        });
      }
    }

    const count = await this.prisma.commentLike.count({
      where: { commentId },
    });

    return {
      message: existingLike
        ? 'Comment unliked successfully'
        : 'Comment liked successfully',
      isLiked: !existingLike,
      count,
    };
  }

  async removeCommentLike(commentId: string, userId: string) {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
    });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    await this.prisma.commentLike.deleteMany({
      where: { userId, commentId },
    });

    const count = await this.prisma.commentLike.count({
      where: { commentId },
    });

    return {
      message: 'Comment like removed successfully',
      isLiked: false,
      count,
    };
  }
}