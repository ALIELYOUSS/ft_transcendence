import { Controller, Get, Post, Body, Patch, Param, ParseUUIDPipe, Delete, UseGuards } from '@nestjs/common';
import { SlotsService } from './slots.service';
import { CreateSlotDto } from './dto/create-slot.dto';
import { UpdateSlotDto } from './dto/update-slot.dto';
import { CurrentUserId } from '../auth/decorators/current-user-id.decorator';
import { JwtGuard } from '../auth/guards/guards';

@Controller('slots')
export class SlotsController {
  constructor(private readonly slotsService: SlotsService) {}

  @Post()
  @UseGuards(JwtGuard)
  create(@Body() dto: CreateSlotDto, @CurrentUserId() userId: string) {
    return this.slotsService.create(dto, userId);
  }
  @Get('locations')
  @UseGuards(JwtGuard)
  findAllLocations(@CurrentUserId() userId: string) {
  return this.slotsService.findAllLocations(userId);
}

  @Get()
  @UseGuards(JwtGuard)
  findAll(@CurrentUserId() userId: string) {
    return this.slotsService.findAll(userId);
  }

  @Get(':id')
  @UseGuards(JwtGuard)
  findOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() userId: string) {
    return this.slotsService.findOne(id, userId);
  }

  @Patch(':id')
  @UseGuards(JwtGuard)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSlotDto,
    @CurrentUserId() userId: string,
  ) {
    return this.slotsService.update(id, userId, dto);
  }

  @Delete(':id')
  @UseGuards(JwtGuard)
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() userId: string) {
    return this.slotsService.remove(id, userId);
  }

  @Post(':id/join')
  @UseGuards(JwtGuard)
  join(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() userId: string) {
    return this.slotsService.join(id, userId);
  }

  @Post(':id/leave')
  @UseGuards(JwtGuard)
  leave(@Param('id', ParseUUIDPipe) id: string, @CurrentUserId() userId: string) {
    return this.slotsService.leave(id, userId);
  }
}