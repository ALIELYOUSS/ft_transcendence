
import {Injectable, NotFoundException,} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {NotificationAction,NotificationType,} from '@prisma/client';
import { NotificationService } from '../notifications/notification.service';

@Injectable()
export class LikesService {
  constructor(private prisma: PrismaService,private readonly notificationService: NotificationService,) {}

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
      where: {
        userId_postId: {
          userId,
          postId,
        },
      },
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

  const existingLike = await this.prisma.like.findUnique({
    where: {
      userId_postId: {
        userId,
        postId,
      },
    },
  });

  const like = await this.prisma.like.upsert({
    where: {
      userId_postId: {
        userId,
        postId,
      },
    },
    update: {},
    create: {
      userId,
      postId,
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

  if (!existingLike && post.userId !== userId) {
    await this.notificationService.createNotification({
      userId: post.userId,
      actorId: userId,
      type: NotificationType.LIKE,
      action: NotificationAction.CREATED,
      title: 'New like',
      message: 'Someone liked your post.',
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
      where: {
        userId,
        postId,
      },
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
      where: {
        userId_commentId: {
          userId,
          commentId,
        },
      },
    });

    return {
      count,
      isLiked: !!userLike,
    };
  }

  async createCommentLike(commentId: string, userId: string) {
    const comment = await this.prisma.comment.findUnique({
      where: { id: commentId },
    });

    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    const existingLike = await this.prisma.commentLike.findUnique({
  where: {
    userId_commentId: {
      userId,
      commentId,
    },
  },
});

    if (existingLike) {
      await this.prisma.commentLike.delete({
        where: {
          userId_commentId: {
            userId,
            commentId,
          },
        },
      });
    } else {
      await this.prisma.commentLike.create({
        data: {
          userId,
          commentId,
        },
      });

      if (comment.userId !== userId) {
        await this.notificationService.createNotification({
          userId: comment.userId,
          actorId: userId,
          type: NotificationType.LIKE,
          action: NotificationAction.CREATED,
          title: 'New comment like',
          message: 'Someone liked your comment.',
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
      where: {
        userId,
        commentId,
      },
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

