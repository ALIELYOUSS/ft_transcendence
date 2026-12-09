import { Controller, Get, Patch, Param, UseGuards, ParseUUIDPipe, Query} from '@nestjs/common';
import { NotificationService } from './notification.service.js';
import { JwtGuard } from '../auth/guards/guards.js';
import { CurrentUserId } from '../auth/decorators/current-user-id.decorator.js';

@Controller('notifications')
@UseGuards(JwtGuard)
export class NotificationController {
  constructor(
    private readonly notificationService: NotificationService,
  ) {}

  @Get()
  getNotifications(
    @CurrentUserId() userId: string,
    @Query('before') before?: string,
  ) {
    return this.notificationService.getNotifications(
      userId,
      before,
    );
  }

  @Patch('read-all')
  markAllAsRead(
    @CurrentUserId() userId: string,
  ) {
    return this.notificationService.markAllAsRead(userId);
  }

  @Patch('chats/:chatId/read')
  markChatAsRead(
    @Param('chatId', ParseUUIDPipe) chatId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.notificationService.markChatAsRead(
      chatId,
      userId,
    );
  }

  @Patch(':id/read')
  markAsRead(
    @Param('id', ParseUUIDPipe) notificationId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.notificationService.markAsRead(
      notificationId,
      userId,
    );
  }
}
