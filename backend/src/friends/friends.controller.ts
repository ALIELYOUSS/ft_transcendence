import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Param,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';

import { FriendsService } from './friends.service';
import { JwtGuard } from '../auth/guards/guards';
import { CurrentUserId } from '../auth/decorators/current-user-id.decorator';

@Controller('friends')
@UseGuards(JwtGuard)
export class FriendsController {
  constructor(private readonly friendsService: FriendsService) {}

  @Get()
  getFriends(@CurrentUserId() userId: string) {
    return this.friendsService.getFriends(userId);
  }

  @Post('requests/:userId')
  sendRequest(
    @CurrentUserId() senderId: string,
    @Param('userId', ParseUUIDPipe) receiverId: string,
  ) {
    return this.friendsService.sendRequest(senderId, receiverId);
  }


  @Get('requests/incoming')
  getIncomingRequests(@CurrentUserId() userId: string) {
    return this.friendsService.getIncomingRequests(userId);
  }

  
  @Patch('requests/:requestId/accept')
  acceptRequest(
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.friendsService.acceptRequest(requestId, userId);
  }

  @Delete('requests/:requestId')
  rejectRequest(
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.friendsService.rejectRequest(requestId, userId);
  }

  @Delete('requests/sent/:userId')
  cancelRequest(
    @CurrentUserId() senderId: string,
    @Param('userId', ParseUUIDPipe) receiverId: string,
  ) {
    return this.friendsService.cancelRequest(senderId, receiverId);
  }

  @Post('blocks/:userId')
  blockUser(
    @CurrentUserId() blockerId: string,
    @Param('userId', ParseUUIDPipe) blockedId: string,
  ) {
    return this.friendsService.blockUser(blockerId, blockedId);
  }

  
  @Delete('blocks/:userId')
  unblockUser(
    @CurrentUserId() blockerId: string,
    @Param('userId', ParseUUIDPipe) blockedId: string,
  ) {
    return this.friendsService.unblockUser(blockerId, blockedId);
  }

  
  @Get('blocks')
  getBlockedUsers(@CurrentUserId() userId: string) {
    return this.friendsService.getBlockedUsers(userId);
  }

  @Delete(':userId')
  removeFriend(
    @Param('userId', ParseUUIDPipe) otherUserId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.friendsService.removeFriend(userId, otherUserId);
  }

}
