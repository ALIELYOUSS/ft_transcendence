import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSlotDto, Place } from './dto/create-slot.dto';
import { UpdateSlotDto } from './dto/update-slot.dto';

const slotInclude = {
  host: {
    select: {
      id: true,
      username: true,
    },
  },
  _count: {
    select: {
      participants: true,
    },
  },
} satisfies Prisma.SlotInclude;

type SlotWithRelations = Prisma.SlotGetPayload<{ include: typeof slotInclude }>;

type SlotRecord = {
  id: string;
  title: string;
  location: Place | null;
  category: string;
  startAt: string;
  endAt: string;
  capacityTarget: number;
  attendeeCount: number;
  status: 'OPEN' | 'FULL' | 'CLOSED';
  host: {
    id: string;
    username: string;
  };
};

@Injectable()
export class SlotsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateSlotDto, currentUserId: string) {
    const startAt = new Date(dto.startAt);
    const endAt = new Date(dto.endAt);
    this.validateSlotTime(startAt, endAt);

    const slot = await this.prisma.slot.create({
      data: {
        title: dto.title,
        locationName: dto.location.name,
        locationX: dto.location.x,
        locationY: dto.location.y,
        category: dto.category ?? 'General',
        startAt,
        endAt,
        capacityTarget: dto.capacityTarget,
        expiresAt: endAt,
        host: {
          connect: { id: currentUserId },
        },
      },
      include: slotInclude,
    });

    return this.toSlotRecord(slot);
  }

  async findAll(currentUserId: string) {
    const slots = await this.prisma.slot.findMany({
      orderBy: { startAt: 'asc' },
      include: slotInclude,
    });

    return {
      currentUserId,
      slots: slots.map((slot) => this.toSlotRecord(slot)),
    };
  }

  findOne(id: string) {
    return this.findSlot(id);
  }

  async update(id: string, dto: UpdateSlotDto) {
    const slot = await this.prisma.slot.findUnique({
      where: { id },
      include: slotInclude,
    });
    if (!slot) throw new NotFoundException('Slot not found');

    const startAt = dto.startAt ? new Date(dto.startAt) : slot.startAt;
    const endAt = dto.endAt ? new Date(dto.endAt) : slot.endAt;
    this.validateSlotTime(startAt, endAt);

    const capacityTarget = dto.capacityTarget ?? slot.capacityTarget;
    const status =
      slot.status === 'CLOSED'
        ? 'CLOSED'
        : slot._count.participants >= capacityTarget
          ? 'FULL'
          : 'OPEN';

    const updatedSlot = await this.prisma.slot.update({
      where: { id },
      data: {
        ...(dto.title !== undefined && { title: dto.title }),
        ...(dto.location && {
          locationName: dto.location.name,
          locationX: dto.location.x,
          locationY: dto.location.y,
        }),
        ...(dto.category !== undefined && { category: dto.category }),
        startAt,
        endAt,
        expiresAt: endAt,
        capacityTarget,
        status,
      },
      include: slotInclude,
    });

    return this.toSlotRecord(updatedSlot);
  }

  async remove(id: string) {
    await this.findSlot(id);
    await this.prisma.slot.delete({ where: { id } });
    return { deleted: true, id };
  }

  async join(id: string, userId: string) {
    this.validateUser(userId);

    return this.prisma.$transaction(async (transaction) => {
      const slot = await transaction.slot.findUnique({
        where: { id },
        include: slotInclude,
      });
      if (!slot) throw new NotFoundException('Slot not found');
      if (slot.status === 'CLOSED') {
        throw new BadRequestException('Slot is closed');
      }

      const existingParticipant = await transaction.slotParticipant.findUnique({
        where: { slotId_userId: { slotId: id, userId } },
      });
      if (existingParticipant) return this.toSlotRecord(slot);

      if (slot._count.participants >= slot.capacityTarget) {
        throw new BadRequestException('Slot is full');
      }

      await transaction.slotParticipant.create({
        data: { slotId: id, userId },
      });

      const updatedSlot = await transaction.slot.update({
        where: { id },
        data: {
          status:
            slot._count.participants + 1 >= slot.capacityTarget ? 'FULL' : 'OPEN',
        },
        include: slotInclude,
      });

      return this.toSlotRecord(updatedSlot);
    });
  }

  async leave(id: string, userId: string) {
    this.validateUser(userId);

    return this.prisma.$transaction(async (transaction) => {
      const slot = await transaction.slot.findUnique({
        where: { id },
        include: slotInclude,
      });
      if (!slot) throw new NotFoundException('Slot not found');

      const result = await transaction.slotParticipant.deleteMany({
        where: { slotId: id, userId },
      });
      if (result.count === 0) return this.toSlotRecord(slot);

      const attendeeCount = await transaction.slotParticipant.count({
        where: { slotId: id },
      });
      const updatedSlot = await transaction.slot.update({
        where: { id },
        data: {
          status:
            slot.status === 'CLOSED'
              ? 'CLOSED'
              : attendeeCount >= slot.capacityTarget
                ? 'FULL'
                : 'OPEN',
        },
        include: slotInclude,
      });

      return this.toSlotRecord(updatedSlot);
    });
  }

  async findSlot(id: string): Promise<SlotRecord> {
    const slot = await this.prisma.slot.findUnique({
      where: { id },
      include: slotInclude,
    });
    if (!slot) throw new NotFoundException('Slot not found');
    return this.toSlotRecord(slot);
  }

  findAllLocations(currentUserId: string) {
    return this.prisma.slot.findMany({
      where: {
        locationX: { not: null },
        locationY: { not: null },
      },
      select: {
        id: true,
        title: true,
        hostId: true,
        locationName: true,
        locationX: true,
        locationY: true,
      },
    }).then((slots) => ({
      currentUserId,
      slots: slots.map((slot) => ({
        id: slot.id,
        title: slot.title,
        hostId: slot.hostId,
        location: {
          x: slot.locationX!,
          y: slot.locationY!,
          name: slot.locationName,
        },
      })),
    }));
  }

  private toSlotRecord(slot: SlotWithRelations): SlotRecord {
    return {
      id: slot.id,
      title: slot.title,
      location:
        slot.locationX === null || slot.locationY === null
          ? null
          : {
              name: slot.locationName,
              x: slot.locationX,
              y: slot.locationY,
            },
      category: slot.category,
      startAt: slot.startAt.toISOString(),
      endAt: slot.endAt.toISOString(),
      capacityTarget: slot.capacityTarget,
      attendeeCount: slot._count.participants,
      status: slot.status,
      host: slot.host,
    };
  }

  private validateUser(userId: string): void {
    if (!userId) throw new NotFoundException('User not found');
  }

  private validateSlotTime(startAt: Date, endAt: Date): void {
    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime()) || endAt <= startAt) {
      throw new BadRequestException('endAt must be after startAt');
    }
  }
}
