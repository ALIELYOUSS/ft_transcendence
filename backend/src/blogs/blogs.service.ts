import { Injectable ,BadRequestException} from '@nestjs/common'
import { PrismaService} from '../prisma/prisma.service'
import { CreateBlogDto } from './create-blog.dto'

const blogSelect = {
    id: true, category: true, title: true, body: true, createdAt: true
} as const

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

    findForUser(userId: string) {
        return this.prisma.blogPost.findMany({
            where: {userId},
            orderBy: {createdAt: 'desc'},
            select: blogSelect,
        })
    }
}