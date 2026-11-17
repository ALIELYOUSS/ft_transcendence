import { Injectable, BadRequestException,NotFoundException,ForbiddenException,} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { ReportPostDto } from './dto/report-post.dto';

@Injectable()
export class PostsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, createPostDto: CreatePostDto) {
    const { content, imageUrl } = createPostDto;

    if (!content?.trim() && !imageUrl) {
      throw new BadRequestException('A post must contain text or an image');
    }

    return this.prisma.post.create({
      data: {
        content,
        imageUrl,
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
  }

  async findAll(userId: string) {
    const posts = await this.prisma.post.findMany({
      // Don't return posts this user hid
      where: {
        hiddenBy: { none: { userId } },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: { id: true, username: true, avatarUrl: true },
        },
        savedBy: {
          where: { userId },
          select: { id: true },
        },
        _count: {
          select: { likes: true, comments: true },
        },
      },
    });

    // Replace savedBy with a simple isSaved flag
    return posts.map(({ savedBy, ...post }) => ({
      ...post,
      isSaved: savedBy.length > 0,
    }));
  }

  async update(
    postId: string,
    userId: string,
    updatePostDto: UpdatePostDto,
  ) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    if (post.userId !== userId) {
      throw new ForbiddenException('You cannot edit this post');
    }

    const content =
      updatePostDto.content !== undefined
        ? updatePostDto.content
        : post.content;

    const imageUrl =
      updatePostDto.imageUrl !== undefined
        ? updatePostDto.imageUrl
        : post.imageUrl;

    if (!content?.trim() && !imageUrl) {
      throw new BadRequestException('A post must contain text or an image');
    }

    return this.prisma.post.update({
      where: { id: postId },
      data: {
        content: updatePostDto.content,
        imageUrl: updatePostDto.imageUrl,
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

    if (post.userId !== userId) {
      throw new ForbiddenException('You cannot delete this post');
    }

    await this.prisma.$transaction([
      this.prisma.comment.deleteMany({ where: { postId } }),
      this.prisma.like.deleteMany({ where: { postId } }),
      this.prisma.hiddenPost.deleteMany({ where: { postId } }),
      this.prisma.postReport.deleteMany({ where: { postId } }),
      this.prisma.savedPost.deleteMany({ where: { postId } }),
      this.prisma.post.delete({ where: { id: postId } }),
    ]);

    return {
      message: 'Post deleted successfully',
    };
  }

  private async ensurePostExists(postId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: { id: true, userId: true },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    return post;
  }

  async hide(postId: string, userId: string) {
    await this.ensurePostExists(postId);

    await this.prisma.hiddenPost.upsert({
      where: { userId_postId: { userId, postId } },
      create: { userId, postId },
      update: {},
    });

    return { hidden: true };
  }

  async unhide(postId: string, userId: string) {
    await this.prisma.hiddenPost.deleteMany({
      where: { userId, postId },
    });

    return { hidden: false };
  }

  async save(postId: string, userId: string) {
    await this.ensurePostExists(postId);

    await this.prisma.savedPost.upsert({
      where: { userId_postId: { userId, postId } },
      create: { userId, postId },
      update: {},
    });

    return { saved: true };
  }

  async unsave(postId: string, userId: string) {
    await this.prisma.savedPost.deleteMany({
      where: { userId, postId },
    });

    return { saved: false };
  }

  async report(postId: string, userId: string, dto: ReportPostDto) {
    const post = await this.ensurePostExists(postId);

    if (post.userId === userId) {
      throw new BadRequestException('You cannot report your own post');
    }

    // One report per user per post: reporting again updates the reason
    await this.prisma.postReport.upsert({
      where: { userId_postId: { userId, postId } },
      create: { userId, postId, reason: dto.reason },
      update: { reason: dto.reason },
    });

    return { reported: true };
  }
}