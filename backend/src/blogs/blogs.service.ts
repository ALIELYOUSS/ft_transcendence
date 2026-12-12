import { ForbiddenException, Injectable, BadRequestException, NotFoundException} from '@nestjs/common'
import { Prisma, FriendStatus, ProfileVisibility , NotificationAction, NotificationType,} from '@prisma/client'
import { PrismaService} from '../prisma/prisma.service'
import { CreateBlogDto } from './create-blog.dto'
import { LikesService } from '../likes/likes.service'
import { CommentsService } from '../comments/comments.service'
import { ListCommentsDto } from '../comments/dto/list-comments.dto'
import { NotificationService } from '../notifications/notification.service'

const blogSelect = { id: true, category: true, title: true, body: true, createdAt: true } as const

@Injectable()
export class BlogsService {
    constructor (
        private readonly prisma: PrismaService,
        private readonly likesService: LikesService,
        private readonly commentsService: CommentsService,
        private readonly notificationService: NotificationService,
    ) {}

   async create(userId: string, data: CreateBlogDto) {
    
    const category = data.category.trim()
    const title = data.title.trim()
    const body = data.body.trim()

    if (!category || !title || !body) {
      throw new BadRequestException('Category, title, and body cannot be empty')}
    if (category.length > 20)
      throw new BadRequestException('Category exceeds maximum length')
    if (title.length > 100)
        throw new BadRequestException('Title exceeds maximum length')
    if (body.length > 1000)
        throw new BadRequestException('Body exceeds maximum length')

    const blog = await this.prisma.blogPost.create({
            data: {category, title, body, userId},
            select: blogSelect,
        })
        await this.notificationService.notifyAcceptedFriends(userId, {
            type: NotificationType.POST,
            action: NotificationAction.CREATED,
            title: 'New blog',
            data: { blogId: blog.id },
        }, (username) => `${username} published a new blog.`)

        return blog
    }

    findMine(userId: string) {
        return this.prisma.blogPost.findMany({
            where: {userId},
            orderBy: {createdAt: 'desc'},
            select: blogSelect,
        })
    }


    async findAll( query: { page?: string; limit?: string; order?: string }, userId: string) {
        const page = query.page ? parseInt(query.page, 10) : 1;
        const limit = query.limit ? parseInt(query.limit, 10) : 10;
        const order: Prisma.SortOrder = query.order === 'asc' ? 'asc' : 'desc';

        const friendRows = await this.prisma.friend.findMany({
            where: {
                status: FriendStatus.ACCEPTED,
                OR: [{ userId }, { friendId: userId }],
            },
            select: { userId: true, friendId: true },
        });

        const friendIds = friendRows.map((row) =>
            row.userId === userId ? row.friendId : row.userId,
        );

        const where: Prisma.BlogPostWhereInput = {
            OR: [
                { userId },
                { user: { settings: { is: null } } },
                {
                    user: { settings: { profileVisibility: ProfileVisibility.EVERYONE},},
                },
                {
                    userId: { in: friendIds },
                    user: {settings: { profileVisibility: ProfileVisibility.FRIENDS,},},
                },
            ],
        };

        const [total, blogs] = await this.prisma.$transaction([
            this.prisma.blogPost.count({ where }),

            this.prisma.blogPost.findMany({
                where,
                orderBy: [
                    { createdAt: order },
                    { id: 'asc' },
                ],
                skip: (page - 1) * limit,
                take: limit,
                include: {
                    user: {
                        select: { id: true, username: true, avatarUrl: true,},
                    },
                    _count: {
                        select: { likes: true, comments: true,},
                    },
                },
            }),
        ]);

        return { data: blogs, meta: { total, page, limit, totalPages: Math.ceil(total / limit),},
        };
    }


    async findForUser(userId: string, viewerId: string) {
        if (userId !== viewerId) {
            const target = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { settings: {select: {profileVisibility: true}}},
            })

            if (!target) {
                throw new NotFoundException('User not found')}

            const visibility =
                target.settings?.profileVisibility ?? ProfileVisibility.EVERYONE
            if (visibility === ProfileVisibility.PRIVATE) {
                return [] }

            if (visibility === ProfileVisibility.FRIENDS) {
                const acceptedFriend = await this.prisma.friend.findFirst({
                    where: { status: FriendStatus.ACCEPTED,
                        OR: [
                            { userId: viewerId, friendId: userId },
                            { userId, friendId: viewerId },
                        ],
                    },
                    select: { id: true },
                })

                if (!acceptedFriend) {
                    throw new ForbiddenException('You cannot view this profile')
                }
            }
        }

        return this.prisma.blogPost.findMany({
            where: {userId},
            orderBy: {createdAt: 'desc'},
            select: blogSelect,
        })
    }

    async findLikes(blogId: string, userId: string) {
        await this.assertCanViewBlog(blogId, userId)
        return this.likesService.findBlogLikes(blogId, userId)
    }

    async createLike(blogId: string, userId: string) {
        await this.assertCanViewBlog(blogId, userId)
        return this.likesService.createBlogLike(blogId, userId)
    }

    async removeLike(blogId: string, userId: string) {
        await this.assertCanViewBlog(blogId, userId)
        return this.likesService.removeBlogLike(blogId, userId)
    }

    async findComments(blogId: string, userId: string, query: ListCommentsDto) {
        await this.assertCanViewBlog(blogId, userId)
        return this.commentsService.findBlogAll(blogId, userId, query)
    }

    async createComment(blogId: string, content: string, userId: string) {
        await this.assertCanViewBlog(blogId, userId)
        return this.commentsService.createBlogComment(blogId, content, userId)
    }

    async remove(blogId: string, userId: string) {
        const blog = await this.prisma.blogPost.findUnique({
            where: { id: blogId },
            select: { userId: true },
        })

        if (!blog) {
            throw new NotFoundException('Blog not found')
        }

        if (blog.userId !== userId) {
            throw new ForbiddenException('You cannot delete this blog')
        }

        await this.prisma.blogPost.delete({ where: { id: blogId } })

        await this.notificationService.notifyAcceptedFriends(userId, {
            type: NotificationType.POST,
            action: NotificationAction.DELETED,
            title: 'Blog deleted',
        }, (username) => `${username} deleted a blog.`)

        return { message: 'Blog deleted successfully' }
    }

    private async assertCanViewBlog(blogId: string, viewerId: string) {
        const blog = await this.prisma.blogPost.findUnique({
            where: { id: blogId },
            select: { userId: true },
        })

        if (!blog) {
            throw new NotFoundException('Blog not found')
        }

        await this.assertCanViewBlogs(blog.userId, viewerId)
    }

    private async assertCanViewBlogs(ownerId: string, viewerId: string) {
        if (ownerId === viewerId) {
            return
        }

        const target = await this.prisma.user.findUnique({
            where: { id: ownerId },
            select: { settings: { select: { profileVisibility: true } } },
        })

        if (!target) {
            throw new NotFoundException('User not found')
        }

        const visibility =
            target.settings?.profileVisibility ?? ProfileVisibility.EVERYONE

        if (visibility === ProfileVisibility.PRIVATE) {
            throw new ForbiddenException('You cannot view this profile')
        }

        if (visibility === ProfileVisibility.FRIENDS) {
            const acceptedFriend = await this.prisma.friend.findFirst({
                where: {
                    status: FriendStatus.ACCEPTED,
                    OR: [
                        { userId: viewerId, friendId: ownerId },
                        { userId: ownerId, friendId: viewerId },
                    ],
                },
                select: { id: true },
            })

            if (!acceptedFriend) {
                throw new ForbiddenException('You cannot view this profile')
            }
        }
    }
}