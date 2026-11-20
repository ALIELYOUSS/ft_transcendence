import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { CreateSlotDto, Place } from './dto/create-slot.dto';
import { UpdateSlotDto } from './dto/update-slot.dto';

const DEMO_USER_ID = '10000000-0000-4000-8000-000000000001';

type SlotRecord = {
  id: string;
  title: string;
  location: Place;
  category: string;
  startAt: string;
  endAt: string;
  capacityTarget: number;
  attendeeCount: number;
  status: 'OPEN' | 'FULL';
  host: {
    id: string | undefined;
    name: string;
    username: string;
  };
};

@Injectable()
export class SlotsService {
  private readonly slots: SlotRecord[] = [];

  create(dto: CreateSlotDto): SlotRecord {
    const startAt = new Date(dto.startAt);
    const endAt = new Date(dto.endAt);
    this.validateSlotTime(startAt, endAt);

    //if (dto.hostId && dto.hostId !== DEMO_USER_ID) {
      //throw new NotFoundException('Host user not found');
    //}

    const slot: SlotRecord = {
      id: randomUUID(),
      title: dto.title,
      location: dto.location,
      category: dto.category ?? 'General',
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
      capacityTarget: dto.capacityTarget,
      attendeeCount: 0,
      status: 'OPEN',
      host: {
        id: dto.hostId,
        name: 'demo-user',
        username: 'demo-user',
      },
    };

    this.slots.push(slot);
    console.log(slot);
    return slot;
  }

  findAll() {
    return {
      currentUserId: DEMO_USER_ID,
      slots: [...this.slots].sort(
        (first, second) => Date.parse(first.startAt) - Date.parse(second.startAt),
      ),
    };
  }

  findOne(id: string): SlotRecord {
    return this.findSlot(id);
  }

  update(id: string, dto: UpdateSlotDto): SlotRecord {
    const slot = this.findSlot(id);
    const startAt = new Date(dto.startAt ?? slot.startAt);
    const endAt = new Date(dto.endAt ?? slot.endAt);
    this.validateSlotTime(startAt, endAt);

    slot.title = dto.title ?? slot.title;
    if (dto.location) slot.location = dto.location;
    slot.category = dto.category ?? slot.category;
    slot.capacityTarget = dto.capacityTarget ?? slot.capacityTarget;
    slot.startAt = startAt.toISOString();
    slot.endAt = endAt.toISOString();
    slot.status = slot.attendeeCount >= slot.capacityTarget ? 'FULL' : 'OPEN';
    return slot;
  }

  remove(id: string) {
    const index = this.slots.findIndex((slot) => slot.id === id);
    if (index === -1) throw new NotFoundException('Slot not found');

    this.slots.splice(index, 1);
    return { deleted: true, id };
  }

  join(id: string, userId?: string): SlotRecord {
    const slot = this.findSlot(id);
    this.validateUser(userId);

    if (slot.attendeeCount > 0) return slot;
    if (slot.attendeeCount >= slot.capacityTarget) {
      throw new BadRequestException('Slot is full');
    }

    slot.attendeeCount += 1;
    if (slot.attendeeCount >= slot.capacityTarget) slot.status = 'FULL';
    return slot;
  }

  leave(id: string, userId?: string): SlotRecord {
    const slot = this.findSlot(id);
    this.validateUser(userId);

    slot.attendeeCount = 0;
    slot.status = 'OPEN';
    return slot;
  }

  private findSlot(id: string): SlotRecord {
    const slot = this.slots.find((item) => item.id === id);
    if (!slot) throw new NotFoundException('Slot not found');
    return slot;
  }

  private validateUser(userId?: string): void {
    if (userId && userId !== DEMO_USER_ID) throw new NotFoundException('User not found');
  }

  private validateSlotTime(startAt: Date, endAt: Date): void {
    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime()) || endAt <= startAt) {
      throw new BadRequestException('endAt must be after startAt');
    }
  }
 findAllLocations() {
  return {
    currentUserId: DEMO_USER_ID,
    slots: this.slots.map((slot) => ({
      id: slot.id,
      title: slot.title,
      location: {
        x: slot.location.x,
        y: slot.location.y,
        name: slot.location.name,
      },
      hostId: slot.host.id,
    })),
  };
}
}
