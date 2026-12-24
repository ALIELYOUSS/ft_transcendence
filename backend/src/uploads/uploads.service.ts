import { Injectable, BadRequestException, ForbiddenException, NotFoundException,} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { mkdir, writeFile, unlink } from 'fs/promises';
import { join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { assertCanAccessOwnerContent } from '../common/content-visibility.helper';


@Injectable()
export class UploadsService {
  constructor(private readonly prisma: PrismaService) {}

  async assertUserCanSeePostImage(filename: string, viewerId: string) {
    const file = await this.prisma.uploadedFile.findUnique({
      where: {
        storageKey: `posts/${filename}`,
      },
      include: {
        post: {
          select: {
            userId: true,
          },
        },
      },
    });

    if (
      !file ||
      file.purpose !== 'POST' ||
      !file.postId ||
      !file.post
    ) {
      throw new NotFoundException('Post image not found');
    }

    if (file.ownerId !== file.post.userId) {
      throw new NotFoundException('Post image not found');
    }

    await assertCanAccessOwnerContent(
      this.prisma,
      file.post.userId,
      viewerId,
    );

    return {
      path: join(process.cwd(), 'uploads', file.storageKey),
      mimeType: file.mimeType,
    };
  }


  private async detectFile(file: Express.Multer.File) {
    if (!file || !file.buffer) {
      throw new BadRequestException('No file provided');
    }

    if (file.size === 0 || file.buffer.length === 0) {
      throw new BadRequestException('File is empty');
    }


    if (file.size > 5 * 1024 * 1024) {
      throw new BadRequestException('File must be smaller than 5MB');
    }

    if (/\.(php|phtml|exe|sh|js|html?|svg)(\.|$)/i.test(file.originalname)) {
      throw new BadRequestException('Suspicious file name');
    }

    const extension = file.originalname
      .toLowerCase()
      .split('.')
      .pop();

    const { fileTypeFromBuffer } = await import('file-type');
    const detected = await fileTypeFromBuffer(file.buffer);

    const images: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
      'image/gif': '.gif',
    };

    if (detected && images[detected.mime]) {
      if (file.mimetype !== detected.mime) {
        throw new BadRequestException('File type mismatch');
      }

      return {
        mimeType: detected.mime,
        extension: images[detected.mime],
      };
    }

    if (detected?.mime === 'application/pdf') {
      if (
        file.mimetype !== 'application/pdf' ||
        extension !== 'pdf'
      ) {
        throw new BadRequestException('Invalid PDF file');
      }

      return {
        mimeType: 'application/pdf',
        extension: '.pdf',
      };
    }

    if (
      extension === 'txt' &&
      (file.mimetype === 'text/plain' ||
        file.mimetype === 'application/octet-stream')
    ) {
      try {
        const content = new TextDecoder('utf-8', {
          fatal: true,
        }).decode(file.buffer);

        if (/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(content)) {
          throw new Error('Invalid text content');
        }
      } catch {
        throw new BadRequestException('Invalid TXT file');
      }

      return {
        mimeType: 'text/plain',
        extension: '.txt',
      };
    }

    throw new BadRequestException('Unsupported file format');
  }

  
  private async saveFile(
    file: Express.Multer.File,
    ownerId: string,
    purpose: 'AVATAR' | 'POST' | 'CHAT',
    folder: string,
    isPrivate: boolean,
    postId?: string,
    chatId?: string,
  ) {
    const detected = await this.detectFile(file);

    if (
      purpose !== 'CHAT' &&
      !detected.mimeType.startsWith('image/')
    ) {
      throw new BadRequestException(
        'Only images are allowed for posts and avatars',
      );
    }

    const filename = `${randomUUID()}${detected.extension}`;
    const storageKey = `${folder}/${filename}`;

    const uploadDirectory = join(
      process.cwd(),
      'uploads',
      folder,
    );

    const filePath = join(
      process.cwd(),
      'uploads',
      storageKey,
    );

    await mkdir(uploadDirectory, { recursive: true });

    await writeFile(filePath, file.buffer);

    try {
      const savedFile = await this.prisma.uploadedFile.create({
        data: {
          ownerId,
          originalName: file.originalname,
          storageKey,
          mimeType: detected.mimeType,
          size: file.size,
          purpose,
          ...(postId && { postId }),
          ...(chatId && { chatId }),
        },
      });

      return {
        message: 'File uploaded successfully',
        fileId: savedFile.id,
        originalName: savedFile.originalName,
        mimeType: savedFile.mimeType,
        size: savedFile.size,
        ...(!isPrivate && {
          fileUrl: `/uploads/${storageKey}`,
        }),
      };
    } catch (error) {
      await unlink(filePath);
      throw error;
    }
  }

 
  async saveImage(
    file: Express.Multer.File,
    type: string,
    ownerId: string,
  ) {
    if ( type !== 'avatars') {
      throw new BadRequestException('Invalid upload type');
    }

    const oldAvatars = await this.prisma.uploadedFile.findMany({
      where: {
        ownerId,
        purpose: 'AVATAR',
      },
    });

    const newAvatar = await this.saveFile(
      file,
      ownerId,
      'AVATAR',
      'avatars',
      false,
    );

    try {
      
      await this.prisma.user.update({
        where: { id: ownerId },
        data: {
          avatarUrl: newAvatar.fileUrl,
        },
      });
    } catch (error) {
      await this.deleteFile(newAvatar.fileId, ownerId);
      throw error;
    }

    // delete prev avatar files
    for (const avatar of oldAvatars) {
      await this.deleteFile(avatar.id, ownerId);
    }

    return newAvatar;
  }

  // upload a chat attachm
  async saveChatAttachment(
    file: Express.Multer.File,
    chatId: string,
    ownerId: string,
  ) {
    const chat = await this.prisma.groupChat.findUnique({
      where: { id: chatId },
      select: { isActive: true },
    });

    if (!chat || !chat.isActive) {
      throw new NotFoundException('Chat not found or inactive');
    }

    const participant =
      await this.prisma.groupChatParticipant.findUnique({
        where: {
          chatId_userId: {
            chatId,
            userId: ownerId,
          },
        },
      });

    if (!participant) {
      throw new ForbiddenException(
        'You are not a member of this chat',
      );
    }

    return this.saveFile(
      file,
      ownerId,
      'CHAT',
      'private/chat',
      true,
      undefined,
      chatId,
    );
  }


  async getFileForDownload(fileId: string, userId: string) {
    const file = await this.prisma.uploadedFile.findUnique({
      where: { id: fileId },
    });

    if (!file || file.purpose !== 'CHAT' || !file.chatId) {
      throw new NotFoundException('File not found');
    }

    const participant = await this.prisma.groupChatParticipant.findUnique({
      where: { chatId_userId: { chatId: file.chatId, userId } },
    });

    if (!participant || participant.isDeleted) {
      throw new ForbiddenException('You are not a member of this chat');
    }

    return {
      path: join(process.cwd(), 'uploads', file.storageKey),
      mimeType: file.mimeType,
      originalName: file.originalName,
    };
  }

  // delete from disk and database
  async deleteFile(fileId: string, userId: string) {
    const file = await this.prisma.uploadedFile.findUnique({
      where: { id: fileId },
    });

    if (!file) {
      throw new NotFoundException('File not found');
    }

    if (file.ownerId !== userId) {
      throw new ForbiddenException('You do not own this file');
    }

    const filePath = join(
      process.cwd(),
      'uploads',
      file.storageKey,
    );

    try {
      await unlink(filePath);
    } catch (error) {
      const fileError = error as NodeJS.ErrnoException;

      if (fileError.code !== 'ENOENT') {
        throw error;
      }
    }

    await this.prisma.uploadedFile.delete({
      where: { id: fileId },
    });

    return {
      message: 'File deleted successfully',
    };
  }

  // upload  img
  async savePostImages(
    files: Express.Multer.File[],
    ownerId: string,
    postId: string,
  ) {
    if (!files || files.length === 0) {
      return [];
    }

    if (files.length > 1) {
      throw new BadRequestException(
        'A post can contain only one image',
      );
    }

    const uploadedFiles: { fileId: string }[] = [];

    try {
      for (const file of files) {
        const savedFile = await this.saveFile(
          file,
          ownerId,
          'POST',
          'posts',
          false,
          postId,
        );

        uploadedFiles.push(savedFile);
      }

      return uploadedFiles;
    } catch (error) {
      for (const uploadedFile of uploadedFiles) {
        await this.deleteFile(
          uploadedFile.fileId,
          ownerId,
        );
      }

      throw error;
    }
  }
}


