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

    await this.blocksService.assertNotBlocked(userId, [post.userId], 'Post not found');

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

  async findBlogLikes(blogId: string, userId: string) {
    const blog = await this.prisma.blogPost.findUnique({
      where: { id: blogId },
      select: { userId: true },
    });

    if (!blog) {
      throw new NotFoundException('Blog not found');
    }

    await this.blocksService.assertNotBlocked(userId, [blog.userId], 'Blog not found');

    const [count, userLike] = await Promise.all([
      this.prisma.like.count({ where: { blogId } }),
      this.prisma.like.findFirst({ where: { userId, blogId }, select: { id: true },}),
    ]);

    return { count, isLiked: Boolean(userLike) };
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

  async createBlogLike(blogId: string, userId: string) {
    const blog = await this.prisma.blogPost.findUnique({
      where: { id: blogId },
      select: { userId: true },
    });

    if (!blog) {
      throw new NotFoundException('Blog not found');
    }

    await this.blocksService.assertNotBlocked(userId, [blog.userId], 'Blog not found');

    const existingLike = await this.prisma.like.findFirst({ where: { userId, blogId }, select: { id: true },});

    const like = await this.prisma.like.upsert({
      where: { userId_blogId: { userId, blogId } },
      update: {},
      create: { userId, blogId },
      include: {
        user: {
          select: { id: true, username: true, avatarUrl: true },
        },
      },
    });

    if (!existingLike && blog.userId !== userId) {
      await this.notificationService.createNotification({
        userId: blog.userId,
        actorId: userId,
        type: NotificationType.LIKE,
        action: NotificationAction.CREATED,
        title: 'New like',
        message: 'Someone liked your blog.',
        data: {
          blogId,
          likeId: like.id,
        },
      });
    }

    const count = await this.prisma.like.count({ where: { blogId } });

    return { count, isLiked: true };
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

  async removeBlogLike(blogId: string, userId: string) {
    const blog = await this.prisma.blogPost.findUnique({
      where: { id: blogId },
      select: { userId: true },
    });

    if (!blog) {
      throw new NotFoundException('Blog not found');
    }

    await this.blocksService.assertNotBlocked(userId, [blog.userId], 'Blog not found');
    await this.prisma.like.deleteMany({ where: { userId, blogId } });

    const count = await this.prisma.like.count({ where: { blogId } });

    return { message: 'Like removed successfully', isLiked: false, count };
  }

}