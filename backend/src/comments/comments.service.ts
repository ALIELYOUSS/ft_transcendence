import {Injectable,NotFoundException,} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationAction, NotificationType } from '@prisma/client';
import { NotificationService } from '../notifications/notification.service';
import { ListCommentsDto } from './dto/list-comments.dto';
import { assertCanAccessOwnerContent } from '../common/content-visibility.helper';

@Injectable()
export class CommentsService {
  constructor(
    private prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  async findAll(postId: string, userId: string, query: ListCommentsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });


    if (!post) {
      throw new NotFoundException('Post not found');
    }

    await assertCanAccessOwnerContent(this.prisma, post.userId, userId);

    const where = {
      postId,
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

  async findBlogAll(blogId: string, userId: string, query: ListCommentsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const blog = await this.prisma.blogPost.findUnique({
      where: { id: blogId },
      select: { userId: true },
    });


    if (!blog) {
      throw new NotFoundException('Blog not found');
    }

    const where = {
      blogId,
    };

    await assertCanAccessOwnerContent(this.prisma, blog.userId, userId);

    const [total, data] = await this.prisma.$transaction([
      this.prisma.comment.count({ where }),
      this.prisma.comment.findMany({
        where,
        include: {
          user: {
            select: {id: true, username: true, avatarUrl: true},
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

    await assertCanAccessOwnerContent(this.prisma, post.userId, userId);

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
        message: `${createdComment.user.username} commented on your post.`,
        data: {
          postId,
          commentId: createdComment.id,
        },
      });
    }

    return createdComment;
  }

  async createBlogComment(
    blogId: string,
    content: string,
    userId: string,
  ) {
    const blog = await this.prisma.blogPost.findUnique({
      where: { id: blogId },
      select: { userId: true },
    });

    if (!blog) {
      throw new NotFoundException('Blog not found');
    }
    
    await assertCanAccessOwnerContent(this.prisma, blog.userId, userId);

    const createdComment = await this.prisma.comment.create({
      data: {content: content.trim(), blogId, userId,},
      include: {
        user: {
          select: {id: true, username: true, avatarUrl: true},
        },
      },
    });

    if (blog.userId !== userId) {
      await this.notificationService.createNotification({
        userId: blog.userId,
        actorId: userId,
        type: NotificationType.COMMENT,
        action: NotificationAction.CREATED,
        title: 'New comment',
        message: `${createdComment.user.username} commented on your blog.`,
        data: {
          blogId,
          commentId: createdComment.id,
        },
      });
    }

    return createdComment;
  }
}