import {Controller,Post,Get,Patch,Delete,Param,ParseUUIDPipe,Body,UseGuards,Req,} from '@nestjs/common';

import { ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';

import { PostsService } from './posts.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { ReportPostDto } from './dto/report-post.dto';
import { JwtGuard } from '../auth/Guards/guards';

interface AuthenticatedRequest extends Request {
  user: {
    sub: string;
  };
}

@Controller('posts')
@UseGuards(JwtGuard)
@ApiBearerAuth()
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @Post()
  create(
    @Body() createPostDto: CreatePostDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.postsService.create(request.user.sub, createPostDto);
  }

  // Now needs a login: hidden posts are filtered per user.
  @Get()
  findAll(@Req() request: AuthenticatedRequest) {
    return this.postsService.findAll(request.user.sub);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updatePostDto: UpdatePostDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.postsService.update(id, request.user.sub, updatePostDto);
  }

  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.postsService.remove(id, request.user.sub);
  }

  // Hide
  @Post(':id/hide')
  hide(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.postsService.hide(id, request.user.sub);
  }

  @Delete(':id/hide')
  unhide(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.postsService.unhide(id, request.user.sub);
  }

  // Save
  @Post(':id/save')
  save(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.postsService.save(id, request.user.sub);
  }

  @Delete(':id/save')
  unsave(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.postsService.unsave(id, request.user.sub);
  }

  // Report
  @Post(':id/report')
  report(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() reportPostDto: ReportPostDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.postsService.report(id, request.user.sub, reportPostDto);
  }
}