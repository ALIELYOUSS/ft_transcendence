import {Body, Controller, Get, Post, UseGuards, Param, ParseUUIDPipe, Delete, Query} from '@nestjs/common'
import { CurrentUserId } from '../auth/decorators/current-user-id.decorator'
import { JwtGuard } from '../auth/guards/guards'
import { CreateBlogDto } from './create-blog.dto'
import { BlogsService } from './blogs.service'
import { CreateCommentDto } from '../comments/dto/create-comment.dto'
import { ListCommentsDto } from '../comments/dto/list-comments.dto'

@Controller('blogs')
@UseGuards(JwtGuard)
export class BlogsController{
    constructor(private readonly blogsService: BlogsService) {}

    @Post()
    create( @CurrentUserId() UserId: string, @Body() body: CreateBlogDto,){
        return this.blogsService.create(UserId, body)
    }

    @Get()
    findAll(
        @Query() query: { page?: string; limit?: string; order?: string },
        @CurrentUserId() userId: string,
    ) {
        return this.blogsService.findAll(query, userId)
    }

    @Get('me')
    findMine(@CurrentUserId() userId: string){
        return this.blogsService.findMine(userId)
    }

    @Get('user/:userId')
    findForUser(
        @Param('userId', ParseUUIDPipe) userId: string, @CurrentUserId() viewerId: string) {
        return this.blogsService.findForUser(userId, viewerId)
    }

    @Get(':blogId/likes')
    findLikes(
        @Param('blogId', ParseUUIDPipe) blogId: string,
        @CurrentUserId() userId: string,
    ) {
        return this.blogsService.findLikes(blogId, userId)
    }

    @Post(':blogId/likes')
    createLike(
        @Param('blogId', ParseUUIDPipe) blogId: string,
        @CurrentUserId() userId: string,
    ) {
        return this.blogsService.createLike(blogId, userId)
    }

    @Delete(':blogId/likes')
    removeLike(
        @Param('blogId', ParseUUIDPipe) blogId: string,
        @CurrentUserId() userId: string,
    ) {
        return this.blogsService.removeLike(blogId, userId)
    }

    @Get(':blogId/comments')
    findComments(
        @Param('blogId', ParseUUIDPipe) blogId: string,
        @Query() query: ListCommentsDto,
        @CurrentUserId() userId: string,
    ) {
        return this.blogsService.findComments(blogId, userId, query)
    }

    @Post(':blogId/comments')
    createComment(
        @Param('blogId', ParseUUIDPipe) blogId: string,
        @Body() body: CreateCommentDto,
        @CurrentUserId() userId: string,
    ) {
        return this.blogsService.createComment(blogId, body.content, userId)
    }

    @Delete(':blogId')
    remove(
        @Param('blogId', ParseUUIDPipe) blogId: string,
        @CurrentUserId() userId: string,
    ) {
        return this.blogsService.remove(blogId, userId)
    }
}