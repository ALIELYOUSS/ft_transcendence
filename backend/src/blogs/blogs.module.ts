import { Module } from '@nestjs/common'
import { PrismaModule } from '../prisma/prisma.module'
import { LikesModule } from '../likes/likes.module'
import { CommentsModule } from '../comments/comments.module'

import { BlogsController } from './blogs.controller'
import { BlogsService } from './blogs.service'

@Module({
  imports: [PrismaModule, LikesModule, CommentsModule],
  controllers: [BlogsController],
  providers: [BlogsService],
})
export class BlogsModule {}