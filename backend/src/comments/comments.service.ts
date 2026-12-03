import {Injectable,NotFoundException, BadRequestException,} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {NotificationAction,NotificationType,} from '@prisma/client';
import { NotificationService } from '../notifications/notification.service';

@Injectable()
export class CommentsService {
  constructor(private prisma: PrismaService, private readonly notificationService: NotificationService,) {}

  async findAll(postId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    return this.prisma.comment.findMany({
      where: { postId, parentId: null },
      include: {
        user: {
          select: { id: true, username: true, avatarUrl: true },
        },
        replies: {
          include: {
            user: {
              select: { id: true, username: true, avatarUrl: true },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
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

    if (parentId) {
      const parent = await this.prisma.comment.findUnique({
        where: { id: parentId },
      });

      if (!parent || parent.postId !== postId) {
        throw new BadRequestException(
          'Parent comment does not belong to this post',
        );
      }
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

    const recipientId = parentId
      ? (
          await this.prisma.comment.findUnique({
            where: { id: parentId },
            select: { userId: true },
          })
        )?.userId
      : post.userId;

   
    if (recipientId && recipientId !== userId) {
      await this.notificationService.createNotification({
        userId: recipientId,
        actorId: userId,
        type: NotificationType.COMMENT,
        action: NotificationAction.CREATED,
        title: parentId ? 'New reply' : 'New comment',
        message: parentId
          ? 'Someone replied to your comment.'
          : 'Someone commented on your post.',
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

