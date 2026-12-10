import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import {
  FriendStatus,
  NotificationAction,
  NotificationType,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSlotDto, Place } from './dto/create-slot.dto';
import { UpdateSlotDto } from './dto/update-slot.dto';
import { ChatService } from '../chat/chat.service';
import { ChatGateway } from '../chat/chat.gateway';
import { NotificationService } from '../notifications/notification.service';

const slotInclude = {
  host: {
    select: {
      id: true,
      username: true,
    },
  },
  participants: {
    select: {
      userId: true,
    },
  },
} satisfies Prisma.SlotInclude;

type SlotNotification = {
  actorId: string;
  type: NotificationType;
  action: NotificationAction;
  title: string;
  message: string;
  data?: Prisma.InputJsonValue;
};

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
  isJoined: boolean;
  host: {
    id: string;
    username: string;
  };
};

@Injectable()
export class SlotsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SlotsService.name);
  private expirationTimer: ReturnType<typeof setInterval> | null = null;
  private expirationCleanupRunning = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway,
    private readonly notificationService: NotificationService,
  ) {}

  onModuleInit() {
    this.expirationTimer = setInterval(() => {
      void this.cleanupExpiredSlots();
    }, 15_000);
    void this.cleanupExpiredSlots();
  }

  onModuleDestroy() {
    if (this.expirationTimer) {
      clearInterval(this.expirationTimer);
    }
  }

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
        participants: {
          create: {
            user: { connect: { id: currentUserId } },
          },
        },
      },
      include: slotInclude,
    });
    await this.chatService.openChat(slot.id);

    // Create: the host's friends hear about the new Slot.
    await this.notifyHostFriends(currentUserId, {
      type: NotificationType.SLOT,
      action: NotificationAction.CREATED,
      title: 'New slot',
      message: `${slot.host.username} created "${slot.title}".`,
      data: { slotId: slot.id },
    });

    return this.toSlotRecord(slot, true);
  }

  async findAll(currentUserId: string) {
    await this.cleanupExpiredSlots();
    const hostIds = await this.getVisibleHostIds(currentUserId);
    const slots = await this.prisma.slot.findMany({
      where: { hostId: { in: hostIds }, endAt: { gt: new Date() } },
      orderBy: { startAt: 'asc' },
      include: slotInclude,
    });

    return {
      currentUserId,
      slots: slots.map((slot) =>
        this.toSlotRecord(
          slot,
          slot.participants.some((participant) => participant.userId === currentUserId),
        ),
      ),
    };
  }

  findOne(id: string) {
    return this.findSlot(id);
  }

  async update(id: string, userId: string, dto: UpdateSlotDto) {
    await this.cleanupExpiredSlots();
    const slot = await this.prisma.slot.findUnique({
      where: { id },
      include: slotInclude,
    });
    if (!slot) throw new NotFoundException('Slot not found');
    if (slot.hostId !== userId) {
      throw new ForbiddenException('You cannot edit this slot');
    }
    if (slot.endAt <= new Date()) {
      throw new NotFoundException('Slot is no longer available');
    }

    const startAt = dto.startAt ? new Date(dto.startAt) : slot.startAt;
    const endAt = dto.endAt ? new Date(dto.endAt) : slot.endAt;
    this.validateSlotTime(startAt, endAt);

    const capacityTarget = dto.capacityTarget ?? slot.capacityTarget;
    const attendeeCount = this.getAttendeeCount(slot);
    const status =
      slot.status === 'CLOSED'
        ? 'CLOSED'
        : attendeeCount >= capacityTarget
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

    // Update: everyone who joined is told the plan changed.
    await this.notifySlotUsers(
      updatedSlot.participants.map((participant) => participant.userId),
      {
        actorId: userId,
        type: NotificationType.SLOT,
        action: NotificationAction.UPDATED,
        title: 'Slot updated',
        message: `${updatedSlot.host.username} updated "${updatedSlot.title}". Check the new details.`,
        data: { slotId: id },
      },
    );

    return this.toSlotRecord(updatedSlot);
  }

  async remove(id: string, userId: string) {
    const { chat: deletedChat, slot: deletedSlot } = await this.prisma.$transaction(async (transaction) => {
      const slot = await transaction.slot.findUnique({
        where: { id },
        select: {
          id: true,
          hostId: true,
          title: true,
          host: { select: { username: true } },
          participants: { select: { userId: true } },
        },
      });
      if (!slot) throw new NotFoundException('Slot not found');
      if (slot.hostId !== userId) {
        throw new ForbiddenException('You cannot delete this slot');
      }

      const chat = await transaction.groupChat.findUnique({
        where: { slotId: id },
        select: {
          id: true,
          participants: {
            select: { userId: true },
          },
        },
      });

      if (chat) {
        await transaction.message.deleteMany({
          where: { chatId: chat.id },
        });
        await transaction.groupChatParticipant.deleteMany({
          where: { chatId: chat.id },
        });
        await transaction.groupChat.delete({
          where: { id: chat.id },
        });
      }

      await transaction.slotParticipant.deleteMany({
        where: { slotId: id },
      });
      await transaction.slot.delete({ where: { id } });

      return { chat, slot };
    });

    if (deletedChat) {
      for (const participant of deletedChat.participants) {
        this.chatGateway.removeUserFromRoom(participant.userId, deletedChat.id);
      }
    }

    // Delete: old notifications pointing to this Slot are removed (their link is dead),
    // then everyone who joined is told it was cancelled. No slotId: there is nothing to open.
    await this.removeSlotNotifications(id);
    await this.notifySlotUsers(
      deletedSlot.participants.map((participant) => participant.userId),
      {
        actorId: userId,
        type: NotificationType.SLOT,
        action: NotificationAction.DELETED,
        title: 'Slot cancelled',
        message: `${deletedSlot.host.username} cancelled "${deletedSlot.title}".`,
        data: { slotTitle: deletedSlot.title },
      },
    );

    return { deleted: true, id };
  }

  async join(id: string, userId: string) {
    this.validateUser(userId);

    let joinResult: { slot: SlotRecord; joined: boolean } | undefined;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        joinResult = await this.prisma.$transaction(
          async (transaction) => {
            const slot = await transaction.slot.findUnique({
              where: { id },
              include: slotInclude,
            });
            if (!slot) throw new NotFoundException('Slot not found');
            const now = new Date();
            if (slot.endAt <= now) {
              throw new BadRequestException('Slot has ended');
            }
            if (slot.startAt <= now) {
              throw new BadRequestException('Slot has already started');
            }
            if (slot.status === 'CLOSED') {
              throw new BadRequestException('Slot is closed');
            }

            const existingParticipant =
              await transaction.slotParticipant.findUnique({
                where: { slotId_userId: { slotId: id, userId } },
              });
            if (existingParticipant) {
              return { slot: this.toSlotRecord(slot, true), joined: false };
            }

            const attendeeCount = this.getAttendeeCount(slot);
            const isHost = userId === slot.hostId;
            if (!isHost && attendeeCount >= slot.capacityTarget) {
              throw new BadRequestException('Slot is full');
            }

            await transaction.slotParticipant.create({
              data: { slotId: id, userId },
            });

            const updatedSlot = await transaction.slot.update({
              where: { id },
              data: {
                status:
                  attendeeCount + (isHost ? 0 : 1) >= slot.capacityTarget
                    ? 'FULL'
                    : 'OPEN',
              },
              include: slotInclude,
            });
            return { slot: this.toSlotRecord(updatedSlot, true), joined: true };
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
        break;
      } catch (error) {
        if (!this.isSerializationConflict(error)) throw error;
        if (attempt === 2) {
          throw new ConflictException('Slot is being updated; please try again');
        }
      }
    }

    if (!joinResult) {
      throw new ConflictException('Could not complete the slot booking');
    }

    await this.chatService.openChat(id);
    await this.chatService.addParticipant(id, userId);

    if (joinResult.joined) {
      try {
        await this.notificationService.createNotification({
          userId: joinResult.slot.host.id,
          actorId: userId,
          type: NotificationType.SLOT,
          action: NotificationAction.JOINED,
          title: 'Someone joined your slot',
          message: `Someone joined "${joinResult.slot.title}".`,
          data: { slotId: id },
        });
      } catch (error) {
        this.logger.error(
          'Failed to create slot join notification',
          error instanceof Error ? error.stack : String(error),
        );
      }
    }

    return joinResult.slot;
  }

  async leave(id: string, userId: string) {
    this.validateUser(userId);

    const leaveResult = await this.prisma.$transaction(async (transaction) => {
      const slot = await transaction.slot.findUnique({
        where: { id },
        include: slotInclude,
      });
      if (!slot) throw new NotFoundException('Slot not found');
      if (slot.endAt <= new Date()) {
        throw new NotFoundException('Slot is no longer available');
      }
      if (userId === slot.hostId) {
        throw new BadRequestException('The host cannot leave their own slot');
      }

      const result = await transaction.slotParticipant.deleteMany({
        where: { slotId: id, userId },
      });
      if (result.count === 0) {
        return {
          slot: this.toSlotRecord(slot),
          chatId: null,
          left: false,
          hostId: slot.hostId,
          title: slot.title,
        };
      }

      const attendeeCount = await transaction.slotParticipant.count({
        where: { slotId: id, userId: { not: slot.hostId } },
      });
      const chat = await transaction.groupChat.findUnique({
        where: { slotId: id },
        select: { id: true },
      });
      if (chat) {
        await transaction.groupChatParticipant.deleteMany({
          where: { chatId: chat.id, userId },
        });
      }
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

      return {
        slot: this.toSlotRecord(updatedSlot),
        chatId: chat?.id ?? null,
        left: true,
        hostId: slot.hostId,
        title: slot.title,
      };
    });

    if (leaveResult.chatId) {
      this.chatGateway.removeUserFromRoom(userId, leaveResult.chatId);
    }

    // Leaving (deleting your booking): the host is told a seat is free again.
    if (leaveResult.left) {
      await this.notifySlotUsers([leaveResult.hostId], {
        actorId: userId,
        type: NotificationType.SLOT,
        action: NotificationAction.LEFT,
        title: 'Someone left your slot',
        message: `Someone left "${leaveResult.title}".`,
        data: { slotId: id },
      });
    }

    return leaveResult.slot;
  }

  // ----- notifications -----
  // Rule: every create, update or delete of a Slot notifies the people it concerns,
  // never the person who did it. A failed notification never makes the action fail.
  // Each one goes through the shared NotificationService.createNotification.

  private async notifySlotUsers(userIds: string[], input: SlotNotification) {
    const recipients = [...new Set(userIds)].filter((id) => id !== input.actorId);
    const results = await Promise.allSettled(
      recipients.map((userId) => this.notificationService.createNotification({ ...input, userId })),
    );
    for (const result of results) {
      if (result.status === 'rejected') {
        this.logger.error(
          `Failed to create slot ${input.action} notification`,
          result.reason instanceof Error ? result.reason.stack : String(result.reason),
        );
      }
    }
  }

  // New Slot: the host's friends are told, unless the host's profile is private.
  private async notifyHostFriends(hostId: string, input: Omit<SlotNotification, 'actorId'>) {
    try {
      const host = await this.prisma.user.findUnique({
        where: { id: hostId },
        select: { settings: { select: { profileVisibility: true } } },
      });
      if (host?.settings?.profileVisibility === 'PRIVATE') return;

      const friendships = await this.prisma.friend.findMany({
        where: { status: FriendStatus.ACCEPTED, OR: [{ userId: hostId }, { friendId: hostId }] },
        select: { userId: true, friendId: true },
      });
      await this.notifySlotUsers(
        friendships.map((row) => (row.userId === hostId ? row.friendId : row.userId)),
        { ...input, actorId: hostId },
      );
    } catch (error) {
      this.logger.error(
        'Failed to notify friends about a new slot',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  // Deleted Slot: old notifications linking to it are removed (their link is dead).
  private async removeSlotNotifications(slotId: string) {
    try {
      await this.prisma.notification.deleteMany({
        where: { data: { path: ['slotId'], equals: slotId } },
      });
    } catch (error) {
      this.logger.error(
        'Failed to remove notifications of a deleted slot',
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async findSlot(id: string): Promise<SlotRecord> {
    await this.cleanupExpiredSlots();
    const slot = await this.prisma.slot.findFirst({
      where: { id, endAt: { gt: new Date() } },
      include: slotInclude,
    });
    if (!slot) throw new NotFoundException('Slot not found');
    return this.toSlotRecord(slot);
  }

  async findAllLocations(currentUserId: string) {
    await this.cleanupExpiredSlots();
    const hostIds = await this.getVisibleHostIds(currentUserId);
    return this.prisma.slot.findMany({
      where: {
        hostId: { in: hostIds },
        endAt: { gt: new Date() },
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
        endAt: true,
        host: {
          select: {
            avatarUrl: true,
          },
        },
      },
    }).then((slots) => ({
      currentUserId,
      slots: slots.map((slot) => ({
        id: slot.id,
        title: slot.title,
        hostId: slot.hostId,
        endAt: slot.endAt.toISOString(),
        profileImageUrl: slot.host.avatarUrl,
        location: {
          x: slot.locationX!,
          y: slot.locationY!,
          name: slot.locationName,
        },
      })),
    }));
  }

  private async getVisibleHostIds(currentUserId: string): Promise<string[]> {
      const users = await this.prisma.user.findMany({
        select: { id: true },
      });
      return users.map((user) => user.id);

    /*const friendships = await this.prisma.friend.findMany({
      where: {
        status: FriendStatus.ACCEPTED,
        OR: [{ userId: currentUserId }, { friendId: currentUserId }],
      },
      select: { userId: true, friendId: true },
    });

    return [
      ...new Set([
        currentUserId,
        ...friendships.map((friendship) =>
          friendship.userId === currentUserId
            ? friendship.friendId
            : friendship.userId,
        ),
      ]),
    ];*/
  }

  private getAttendeeCount(slot: SlotWithRelations): number {
    return slot.participants.filter(
      (participant) => participant.userId !== slot.hostId,
    ).length;
  }

  private toSlotRecord(
    slot: SlotWithRelations,
    isJoined = false,
  ): SlotRecord {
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
      attendeeCount: this.getAttendeeCount(slot),
      status: slot.status,
      isJoined,
      host: slot.host,
    };
  }

  private validateUser(userId: string): void {
    if (!userId) throw new NotFoundException('User not found');
  }

  private async cleanupExpiredSlots(): Promise<void> {
    if (this.expirationCleanupRunning) return;

    this.expirationCleanupRunning = true;
    const cutoff = new Date();
    try {
      const expiredSlots = await this.prisma.slot.findMany({
        where: { endAt: { lte: cutoff } },
        select: {
          id: true,
          groupChat: {
            select: { isActive: true },
          },
        },
      });

      for (const slot of expiredSlots) {
        try {
          if (slot.groupChat?.isActive) {
            await this.chatService.closeChat(slot.id);
          }
          await this.prisma.slot.updateMany({
            where: { id: slot.id, endAt: { lte: cutoff } },
            data: { status: 'CLOSED' },
          });
        } catch (error) {
          this.logger.error(
            `Could not expire slot ${slot.id}`,
            error instanceof Error ? error.stack : String(error),
          );
        }
      }
    } catch (error) {
      this.logger.error(
        'Could not scan for expired slots',
        error instanceof Error ? error.stack : String(error),
      );
    } finally {
      this.expirationCleanupRunning = false;
    }
  }

  private isSerializationConflict(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2034'
    );
  }

  private validateSlotTime(startAt: Date, endAt: Date): void {
     const now = new Date();
    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime()) || endAt <= startAt) {
      throw new BadRequestException('endAt must be after startAt');
    }
    if(startAt < now)
    {
      throw new BadRequestException('slot start must be in the future');
    }
  }
}
