import { Controller, Get, Post, Body, Patch, Param, Delete, Query } from '@nestjs/common';
import { SlotsService } from './slots.service';
import { CreateSlotDto } from './dto/create-slot.dto';
import { UpdateSlotDto } from './dto/update-slot.dto';

@Controller('slots')
export class SlotsController {
  constructor(private readonly slotsService: SlotsService) {}

  @Post()
  create(@Body() dto: CreateSlotDto) {
    return this.slotsService.create(dto);
  }
  @Get('locations')
  findAllLocations() {
  return this.slotsService.findAllLocations();
}

  @Get()
  findAll() {
    return this.slotsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.slotsService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateSlotDto) {
    return this.slotsService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.slotsService.remove(id);
  }

  @Post(':id/join')
  join(@Param('id') id: string, @Query('userId') userId?: string) {
    return this.slotsService.join(id, userId);
  }

  @Post(':id/leave')
  leave(@Param('id') id: string, @Query('userId') userId?: string) {
    return this.slotsService.leave(id, userId);
  }
}
