import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationAction, NotificationType } from '@prisma/client';
import { NotificationService } from '../notifications/notification.service';
import { assertCanAccessOwnerContent } from '../common/content-visibility.helper';


@Injectable()
export class LikesService {
  constructor(
    private prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  async findAll(postId: string, userId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    await assertCanAccessOwnerContent(this.prisma, post.userId, userId);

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

    await assertCanAccessOwnerContent(this.prisma, blog.userId, userId);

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

    await assertCanAccessOwnerContent(this.prisma, post.userId, userId);

    const include = {user: { select: { id: true, username: true, avatarUrl: true } },};

    let like;
    let created = true;

    try {
      like = await this.prisma.like.create({
        data: { userId, postId },
        include,
      });
    } catch (e) {
      if ((e as { code?: string }).code !== 'P2002') throw e;

      // already liked double click,return the existing like
      created = false;
      like = await this.prisma.like.findUniqueOrThrow({
        where: { userId_postId: { userId, postId } },
        include,
      });
    }

    if (created && post.userId !== userId) {
      await this.notificationService.createNotification({
        userId: post.userId,
        actorId: userId,
        type: NotificationType.LIKE,
        action: NotificationAction.CREATED,
        title: 'New like',
        message: `${like.user.username} liked your post.`,
        data: {postId,likeId: like.id,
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

    await assertCanAccessOwnerContent(this.prisma, blog.userId, userId);

    const include = {
      user: { select: { username: true } },
    };

    let like;
    let created = true;

    try {
      like = await this.prisma.like.create({
        data: { userId, blogId },
        include,
      });
    } catch (e) {
      if ((e as { code?: string }).code !== 'P2002') throw e;

      // already liked (double click)
      created = false;
      like = await this.prisma.like.findUniqueOrThrow({
        where: { userId_blogId: { userId, blogId } },
        include,
      });
    }

    if (created && blog.userId !== userId) {
      await this.notificationService.createNotification({
        userId: blog.userId,
        actorId: userId,
        type: NotificationType.LIKE,
        action: NotificationAction.CREATED,
        title: 'New like',
        message: `${like.user.username} liked your blog.`,
        data: {blogId,likeId: like.id,},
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

    await assertCanAccessOwnerContent(this.prisma, post.userId, userId);

    await this.prisma.like.deleteMany({where: { userId, postId },});

    const count = await this.prisma.like.count({where: { postId },});

    return {message: 'Like removed successfully',isLiked: false,count,};
  }

  async removeBlogLike(blogId: string, userId: string) {
    const blog = await this.prisma.blogPost.findUnique({
      where: { id: blogId },
      select: { userId: true },
    });

    if (!blog) {
      throw new NotFoundException('Blog not found');
    }

    await assertCanAccessOwnerContent(this.prisma, blog.userId, userId);

    await this.prisma.like.deleteMany({ where: { userId, blogId } });

    const count = await this.prisma.like.count({ where: { blogId } });

    return { message: 'Like removed successfully', isLiked: false, count };
  }

}