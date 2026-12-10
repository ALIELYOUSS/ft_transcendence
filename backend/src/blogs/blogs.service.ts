import { ForbiddenException, Injectable, BadRequestException, NotFoundException} from '@nestjs/common'
import { FriendStatus, ProfileVisibility } from '@prisma/client'
import { PrismaService} from '../prisma/prisma.service'
import { CreateBlogDto } from './create-blog.dto'

const blogSelect = { id: true, category: true, title: true, body: true, createdAt: true } as const

@Injectable()
export class BlogsService {
    constructor (private readonly prisma: PrismaService) {}

    create(userId: string, data: CreateBlogDto) {
    
    const category = data.category.trim()
    const title = data.title.trim()
    const body = data.body.trim()

    if (!category || !title || !body) {
      throw new BadRequestException('Category, title, and body cannot be empty')}

    return this.prisma.blogPost.create({
            data: {category, title, body, userId},
            select: blogSelect,
        })
    }

    findMine(userId: string) {
        return this.prisma.blogPost.findMany({
            where: {userId},
            orderBy: {createdAt: 'desc'},
            select: blogSelect,
        })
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
        const blog = await this.prisma.blogPost.findUnique({
            where: { id: blogId },
            select: { userId: true },
        })

        if (!blog) {
            throw new NotFoundException('Blog not found')
        }

        await this.assertCanViewBlogs(blog.userId, userId)

        const [count, userLike] = await Promise.all([
            this.prisma.blogLike.count({ where: { blogId } }),
            this.prisma.blogLike.findUnique({
                where: { userId_blogId: { userId, blogId } },
                select: { id: true },
            }),
        ])

        return { count, isLiked: Boolean(userLike) }
    }

    async createLike(blogId: string, userId: string) {
        const blog = await this.prisma.blogPost.findUnique({
            where: { id: blogId },
            select: { userId: true },
        })

        if (!blog) {
            throw new NotFoundException('Blog not found')
        }

        await this.assertCanViewBlogs(blog.userId, userId)

        await this.prisma.blogLike.upsert({
            where: { userId_blogId: { userId, blogId } },
            update: {},
            create: { userId, blogId },
        })

        const count = await this.prisma.blogLike.count({ where: { blogId } })

        return { count, isLiked: true }
    }

    async removeLike(blogId: string, userId: string) {
        const blog = await this.prisma.blogPost.findUnique({
            where: { id: blogId },
            select: { userId: true },
        })

        if (!blog) {
            throw new NotFoundException('Blog not found')
        }

        await this.assertCanViewBlogs(blog.userId, userId)
        await this.prisma.blogLike.deleteMany({ where: { userId, blogId } })

        const count = await this.prisma.blogLike.count({ where: { blogId } })

        return { message: 'Like removed successfully', isLiked: false, count }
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

        return { message: 'Blog deleted successfully' }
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