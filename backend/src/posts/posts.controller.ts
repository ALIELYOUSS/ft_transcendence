import {Controller,Post,Get,Patch,Delete,Param,ParseUUIDPipe,Body,UseGuards,Req,UseInterceptors,UploadedFiles,Query,ValidationPipe,} from '@nestjs/common';
import {ApiBearerAuth,ApiConsumes,ApiBody,ApiOperation,} from '@nestjs/swagger';
import { Request } from 'express';
import { FilesInterceptor } from '@nestjs/platform-express';
import { PostsService } from './posts.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { SearchPostsDto } from './dto/search-posts.dto';
import { JwtGuard } from '../auth/guards/guards';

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
@ApiOperation({ summary: 'Create a post with one image' })
@ApiConsumes('multipart/form-data')
@ApiBody({
  schema: {
    type: 'object',
    properties: {
      content: {
        type: 'string',
      },
      files: {
        type: 'string',
        format: 'binary',
      },
    },
    },
  })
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

  // get posts 
 @Get()
  @ApiOperation({ summary: 'Search posts with filters, sorting and pagination' })
  findAll(
    @Query(new ValidationPipe({ transform: true, whitelist: true }))
    query: SearchPostsDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.postsService.findAll(query,request.user.sub);
  
  }

  // get a single post by id
  @Get(':id')
  @ApiOperation({ summary: 'Get a single post by ID' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.postsService.findOne(id, request.user.sub);
  }

  // update a post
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

  // delete a post
  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.postsService.remove(id, request.user.sub);
  }

}