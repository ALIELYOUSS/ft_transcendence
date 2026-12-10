import { Controller,Post,Delete,Get,UseInterceptors, UploadedFile, Body, UseGuards, Req, Res, Param, ParseUUIDPipe,} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {ApiBody,ApiConsumes,ApiOperation,ApiBearerAuth,} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { JwtGuard } from '../auth/guards/guards';
import { UploadsService } from './uploads.service';
import { ThrottlerGuard, Throttle } from '@nestjs/throttler';

interface AuthenticatedRequest extends Request {
  user: {
    sub: string;
  };
}


@ApiBearerAuth()
@Controller('uploads')
@UseGuards(JwtGuard, ThrottlerGuard)
@Throttle({ default: { limit: 10, ttl: 60000 } })
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post('image')
  @ApiOperation({ summary: 'Upload a post or avatar image' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
        type: {
          type: 'string',
          enum: ['posts', 'avatars'],
        },
      },
      required: ['file', 'type'],
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
    }),
  )
  uploadImage(
    @UploadedFile() file: Express.Multer.File,
    @Body('type') type: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.uploadsService.saveImage(
      file,
      type,
      request.user.sub,
    );
  }

  @Post('chat/:chatId/attachment')
  @ApiOperation({ summary: 'Upload a chat image or document' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
      required: ['file'],
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: 5 * 1024 * 1024,
      },
    }),
  )
  uploadChatAttachment(
    @UploadedFile() file: Express.Multer.File,
    @Param('chatId', ParseUUIDPipe) chatId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.uploadsService.saveChatAttachment(
      file,
      chatId,
      request.user.sub,
    );
  }

  @Get(':id/download')
  @ApiOperation({ summary: 'Download or preview a chat file (members only)' })
  async download(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Res() res: Response,
  ) {
    const file = await this.uploadsService.getFileForDownload(id, request.user.sub);
    const inline = request.query.inline === '1' && file.mimeType.startsWith('image/');

    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (inline) {
      res.setHeader('Content-Disposition', 'inline');
    } else {
      res.attachment(file.originalName);
    }
    res.setHeader('Content-Type', file.mimeType);
    res.sendFile(file.path);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an uploaded file' })
  deleteFile(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.uploadsService.deleteFile(id, request.user.sub);
  }
}

