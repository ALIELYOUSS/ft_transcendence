import {Controller,Post,Get,Patch,Delete,Param,ParseUUIDPipe,Body,UseGuards,Req,UseInterceptors,UploadedFiles,Query,ValidationPipe,} from '@nestjs/common';
import { Request } from 'express';
import { FilesInterceptor } from '@nestjs/platform-express';
import { PostsService } from './posts.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { SearchPostsDto } from './dto/search-posts.dto';
import { JwtGuard } from '../auth/guards/guards';
import { ThrottlerGuard, Throttle } from '@nestjs/throttler';

interface AuthenticatedRequest extends Request {
  user: {
    sub: string;
  };
}

@Controller('posts')
@UseGuards(JwtGuard,ThrottlerGuard)
@Throttle({ default: { limit: 60, ttl: 60000 } })
export class PostsController {
  constructor(private readonly postsService: PostsService) {}


@Post()
  @UseInterceptors(
    FilesInterceptor('files', 1, {
      limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
      },
    }),
  )
  create(
    @Body() createPostDto: CreatePostDto,
    @UploadedFiles() files: Express.Multer.File[],
    @Req() request: AuthenticatedRequest,
  ) {
    return this.postsService.create(
      request.user.sub,
      createPostDto,
      files || [],
    );
  }

  
 @Get()
  findAll(
    @Query(new ValidationPipe({ transform: true, whitelist: true }))
    query: SearchPostsDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.postsService.findAll(query,request.user.sub);
  
  }

 
  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.postsService.findOne(id, request.user.sub);
  }


  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updatePostDto: UpdatePostDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.postsService.update(
      id,
      request.user.sub,
      updatePostDto,
    );
  }

 
  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.postsService.remove(id, request.user.sub);
  }

}