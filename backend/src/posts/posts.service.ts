import { Injectable, BadRequestException,NotFoundException,ForbiddenException, Logger,} from '@nestjs/common';
import { Prisma, ProfileVisibility, FriendStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UploadsService } from '../uploads/uploads.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { ImageAnalysisService } from '../image-analysis/image-analysis.service';

import { SearchPostsDto } from './dto/search-posts.dto';


@Injectable()
export class PostsService {
  private readonly logger = new Logger(PostsService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadsService: UploadsService,
    private readonly imageAnalysisService: ImageAnalysisService,
  ) {}

  // create a post with multi img
  async create(
    userId: string,
    createPostDto: CreatePostDto,
    files: Express.Multer.File[] = [],
  ) {
    const { content } = createPostDto;

    if (files.length > 1) {
      throw new BadRequestException(
        'A post can contain only one image',
      );
    }

    if (!content?.trim() && files.length === 0) {
      throw new BadRequestException(
        'A post must contain text or at least one image',
      );
    }

    // create the post first to get its ID
    const post = await this.prisma.post.create({
      data: {
        content,
        userId,
      },
    });

    try {
      // save imgs and link them to the created post
      await this.uploadsService.savePostImages(
        files,
        userId,
        post.id,
      );
    } catch (error) {
      // remove the post if img upload fails
      await this.prisma.post.delete({
        where: { id: post.id },
      });

      throw error;
    }

    // Generate tags after successful image validation and saving.
    if (files.length > 0) {
      let tags: string[] | undefined;

      try {
        tags = await this.imageAnalysisService.generateTags(files[0]);
      } catch (error) {
        this.logger.warn(
          `Tag generation failed for post ${post.id}`,
          error instanceof Error ? error.message : String(error),
        );
      }

      if (tags) {
        await this.prisma.post.update({
          where: { id: post.id },
          data: { tags: [...new Set(tags)] },
        });
      }
    }

    // return the post with its usr and imgs
    const createdPost = await this.prisma.post.findUniqueOrThrow({
      where: { id: post.id },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
          },
        },
        images: {
          select: {
            id: true,
            originalName: true,
            mimeType: true,
            size: true,
            storageKey: true,
          },
        },
      },
    });

    return {
      ...createdPost,
      images: createdPost.images.map(({ storageKey, ...image }) => ({
        ...image,
        fileUrl: `/uploads/${storageKey}`,
      })),
    };
  }

  // get posts for usr
    async findAll(query: SearchPostsDto, userId: string) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const order = query.order ?? 'desc';
    const blocks = await this.prisma.block.findMany({
      where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
      select: { blockerId: true, blockedId: true },
    });
    const blockedIds = blocks.map((block) =>
      block.blockerId === userId ? block.blockedId : block.blockerId,
    );

    if (query.authorId && query.authorId !== userId) {
      const target = await this.prisma.user.findUnique({
        where: { id: query.authorId },
        select: {
          settings: {
            select: {
              profileVisibility: true,
            },
          },
        },
      });

      if (!target) {
        throw new NotFoundException('User not found');
      }

      if (blockedIds.includes(query.authorId)) {
        throw new ForbiddenException('You cannot view this profile');
      }

      const visibility =
        target.settings?.profileVisibility ?? ProfileVisibility.EVERYONE;
      if (visibility === ProfileVisibility.PRIVATE) {
        throw new ForbiddenException('You cannot view this profile');
      }

      if (visibility === ProfileVisibility.FOLLOWERS) {
        const acceptedFriend = await this.prisma.friend.findFirst({
          where: {
            status: FriendStatus.ACCEPTED,
            OR: [
              { userId, friendId: query.authorId },
              { userId: query.authorId, friendId: userId },
            ],
          },
          select: { id: true },
        });

        if (!acceptedFriend) {
          throw new ForbiddenException('You cannot view this profile');
        }
      }
    }

    const where: Prisma.PostWhereInput = {
       AND: [
        { userId: { notIn: blockedIds } },
        ...(query.authorId ? [{ userId: query.authorId }] : []),
      ],
      ...(query.tag && {
        tags: {
          has: query.tag,
        },
      }),
      ...(query.q && {
        OR: [
          { content: { contains: query.q, mode: 'insensitive' } },
          { caption: { contains: query.q, mode: 'insensitive' } },
        ],
      }),
      ...((query.from || query.to) && {
        createdAt: {
          ...(query.from && { gte: new Date(query.from) }),
          ...(query.to && { lte: new Date(query.to) }),
        },
      }),
      ...(query.hasImage === 'true' && { images: { some: {} } }),
    };

    const primaryOrder: Prisma.PostOrderByWithRelationInput =
      query.sort === 'likes'
        ? { likes: { _count: order } }
        : query.sort === 'comments'
          ? { comments: { _count: order } }
          : { createdAt: order };

    const [total, posts] = await this.prisma.$transaction([
      this.prisma.post.count({ where }),
      this.prisma.post.findMany({
        where,
        orderBy: [primaryOrder, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      include: {
        user: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
          },
        },
        images: {
          select: {
            id: true,
            originalName: true,
            mimeType: true,
            size: true,
            storageKey: true,
          },
        },
        _count: {
          select: {
            likes: true,
            comments: true,
          },
        },
      },
    }),
  ]);

    const data = posts.map(({ images, ...post }) => ({...post,
      images: images.map(({ storageKey, ...image }) => ({
        ...image,
        fileUrl: `/uploads/${storageKey}`,
      })),
    }));
    return {
      data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  // update a post
  async update(
    postId: string,
    userId: string,
    updatePostDto: UpdatePostDto,
  ) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      include: {
        images: {
          select: { id: true },
        },
      },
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

    if (
      !content?.trim() &&
      !post.imageUrl &&
      post.images.length === 0
    ) {
      throw new BadRequestException(
        'A post must contain text or an image',
      );
    }

    const updatedPost = await this.prisma.post.update({
      where: { id: postId },
      data: {
        content: updatePostDto.content,
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
          },
        },
        images: {
          select: {
            id: true,
            originalName: true,
            mimeType: true,
            size: true,
            storageKey: true,
          },
        },
      },
    });

    return {
      ...updatedPost,
      images: updatedPost.images.map(({ storageKey, ...image }) => ({
        ...image,
        fileUrl: `/uploads/${storageKey}`,
      })),
    };
  }

  // delete a post and its uploaded imgs
  async remove(postId: string, userId: string) {
    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      include: {
        images: {
          select: {
            id: true,
            ownerId: true,
          },
        },
      },
    });

    if (!post) {
      throw new NotFoundException('Post not found');
    }

    if (post.userId !== userId) {
      throw new ForbiddenException('You cannot delete this post');
    }

    // delete imgefiles from disk and database 
    for (const image of post.images) {
      await this.uploadsService.deleteFile(
        image.id,
        image.ownerId,
      );
    }

    // delete the post
    await this.prisma.$transaction([
      this.prisma.comment.deleteMany({ where: { postId } }),
      this.prisma.like.deleteMany({ where: { postId } }),
      this.prisma.post.delete({ where: { id: postId } }),
    ]);

    return {
      message: 'Post deleted successfully',
    };
  }
}