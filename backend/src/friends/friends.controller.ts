import {Controller,Post,Get,Patch,Delete,Param,UseGuards,ParseUUIDPipe,} from '@nestjs/common';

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

  @Delete(':userId')
  removeFriend(
    @Param('userId', ParseUUIDPipe) otherUserId: string,
    @CurrentUserId() userId: string,
  ) {
    return this.friendsService.removeFriend(userId, otherUserId);
  }

}
