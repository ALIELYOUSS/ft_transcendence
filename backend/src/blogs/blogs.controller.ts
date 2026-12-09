import {Body, Controller, Get, Post, UseGuards, Param, ParseUUIDPipe} from '@nestjs/common'
import { CurrentUserId } from '../auth/decorators/current-user-id.decorator'
import { JwtGuard } from '../auth/guards/guards'
import { CreateBlogDto } from './create-blog.dto'
import { BlogsService } from './blogs.service'

@Controller('blogs')
@UseGuards(JwtGuard)
export class BlogsController{
    constructor(private readonly blogsService: BlogsService) {}

    @Post()
    create( @CurrentUserId() UserId: string, @Body() body: CreateBlogDto,){
        return this.blogsService.create(UserId, body)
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
}