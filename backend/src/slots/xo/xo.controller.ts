import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { CurrentUserId } from '../../auth/decorators/current-user-id.decorator';
import { JwtGuard } from '../../auth/guards/guards';
import { CreateXoGameDto, XoMoveDto } from './xo.dto';
import { XoService } from './xo.service';

@Controller('slots/xo')
@UseGuards(JwtGuard)
export class XoController {
  constructor(private readonly xoService: XoService) {}

  // Games and invitations that concern the current user.
  @Get('mine')
  listMine(@CurrentUserId() userId: string) {
    return this.xoService.listMine(userId);
  }

  // People of the Slot the current user can invite.
  @Get('slot/:slotId/mates')
  getMates(@Param('slotId', ParseUUIDPipe) slotId: string, @CurrentUserId() userId: string) {
    return this.xoService.getSlotMates(slotId, userId);
  }

  @Post()
  create(@Body() body: CreateXoGameDto, @CurrentUserId() userId: string) {
    return this.xoService.create(userId, body.slotId, body.inviteeIds);
  }

  @Post(':gameId/accept')
  @HttpCode(200)
  accept(@Param('gameId', ParseUUIDPipe) gameId: string, @CurrentUserId() userId: string) {
    return this.xoService.accept(gameId, userId);
  }

  @Post(':gameId/decline')
  @HttpCode(200)
  decline(@Param('gameId', ParseUUIDPipe) gameId: string, @CurrentUserId() userId: string) {
    return this.xoService.decline(gameId, userId);
  }

  @Post(':gameId/move')
  @HttpCode(200)
  move(
    @Param('gameId', ParseUUIDPipe) gameId: string,
    @Body() body: XoMoveDto,
    @CurrentUserId() userId: string,
  ) {
    return this.xoService.move(gameId, userId, body.index);
  }

  @Post(':gameId/rematch')
  @HttpCode(200)
  rematch(@Param('gameId', ParseUUIDPipe) gameId: string, @CurrentUserId() userId: string) {
    return this.xoService.rematch(gameId, userId);
  }

  @Post(':gameId/leave')
  @HttpCode(200)
  leave(@Param('gameId', ParseUUIDPipe) gameId: string, @CurrentUserId() userId: string) {
    return this.xoService.leave(gameId, userId);
  }
}
