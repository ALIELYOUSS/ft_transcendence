
import {Controller, Get, Post, Body, Param,ParseUUIDPipe, Query, UseGuards, Req,
} from '@nestjs/common';
import { Request } from 'express';
import { CommentsService } from './comments.service';
import { ListCommentsDto } from './dto/list-comments.dto';
import { JwtGuard } from '../auth/guards/guards';
import { CreateCommentDto } from './dto/create-comment.dto';

interface AuthenticatedRequest extends Request {
  user: {
    sub: string;
  };
}

@Controller('posts/:postId/comments')
@UseGuards(JwtGuard)
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Get()
  findAll(
    @Param('postId', ParseUUIDPipe) postId: string,
    @Query() query: ListCommentsDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.commentsService.findAll(postId, request.user.sub, query);
  }

  @Post()
  create(
    @Param('postId', ParseUUIDPipe) postId: string,
    @Body() dto: CreateCommentDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.commentsService.create(
      postId,
      dto.content,
      request.user.sub,
    );
  }
}


