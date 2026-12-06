import {Controller, Get, Post, Delete, Param, ParseUUIDPipe,UseGuards,Req,} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import type { Request } from 'express';
import { LikesService } from './likes.service';
import { JwtGuard } from '../auth/guards/guards';

interface AuthenticatedRequest extends Request {
  user: {
    sub: string;
  };
}

@Controller('comments/:commentId/likes')
@UseGuards(JwtGuard)
@ApiBearerAuth()
export class CommentLikesController {
  constructor(private readonly likesService: LikesService) {}

  @Get()
  findAll(
    @Param('commentId',ParseUUIDPipe) commentId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.likesService.findCommentLikes(
      commentId,
      request.user.sub,
    );
  }

  @Post()
  toggle(
    @Param('commentId',ParseUUIDPipe) commentId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.likesService.createCommentLike(
      commentId,
      request.user.sub,
    );
  }

  @Delete()
  remove(
    @Param('commentId',ParseUUIDPipe) commentId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.likesService.removeCommentLike(
      commentId,
      request.user.sub,
    );
  }
}
