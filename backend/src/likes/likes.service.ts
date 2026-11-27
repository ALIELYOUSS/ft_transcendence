
import {Injectable, NotFoundException,} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class LikesService {
  constructor(private prisma: PrismaService) {}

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

    return this.prisma.like.upsert({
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

    let isLiked: boolean;
    let message: string;

    if (existingLike) {
      await this.prisma.commentLike.delete({
        where: {
          userId_commentId: {
            userId,
            commentId,
          },
        },
      });

      isLiked = false;
      message = 'Comment unliked successfully';
    } else {
      await this.prisma.commentLike.create({
        data: {
          userId,
          commentId,
        },
      });

      isLiked = true;
      message = 'Comment liked successfully';
    }

    const count = await this.prisma.commentLike.count({
      where: { commentId },
    });

    return { message, isLiked, count };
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

