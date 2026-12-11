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
import { randomUUID } from 'crypto';
import { NotificationAction, NotificationType } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { BlocksService } from '../../blocks/blocks.service';
import { ChatGateway } from '../../chat/chat.gateway';
import { NotificationService } from '../../notifications/notification.service';

// XO (tic-tac-toe) between two people of the same Slot.
// Games live only in memory: nothing is written to the database except the
// invitation notification, which goes through the normal notification system.

export type XoMark = 'X' | 'O';
type Cell = XoMark | null;
export type XoStatus = 'WAITING' | 'PLAYING' | 'FINISHED' | 'CANCELLED';
export type XoEndReason = 'WIN' | 'DRAW' | 'LEFT' | 'DECLINED' | 'CANCELLED' | 'EXPIRED';

type XoPlayer = { id: string; username: string; avatarUrl: string | null };

type XoGame = {
  id: string;
  slotId: string;
  slotTitle: string;
  slotEndAt: number;
  hostId: string;
  opponentId: string | null;
  invitedIds: string[];
  declinedIds: Set<string>;
  players: Map<string, XoPlayer>;
  board: Cell[];
  starter: XoMark;
  turn: XoMark;
  status: XoStatus;
  winner: XoMark | 'DRAW' | null;
  winLine: number[] | null;
  endReason: XoEndReason | null;
  leftIds: Set<string>;
  updatedAt: number;
};

export type XoGameView = {
  id: string;
  slotId: string;
  slotTitle: string;
  status: XoStatus;
  board: Cell[];
  turn: XoMark;
  winner: XoMark | 'DRAW' | null;
  winLine: number[] | null;
  endReason: XoEndReason | null;
  host: XoPlayer;
  opponent: XoPlayer | null;
  invited: (XoPlayer & { declined: boolean })[];
  myMark: XoMark | null;
  myRole: 'host' | 'opponent' | 'invited' | 'closed';
  updatedAt: string;
};

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

const UPDATE_EVENT = 'slotXo:update';
const REMOVED_EVENT = 'slotXo:removed';
const CLEANUP_INTERVAL_MS = 60_000;
const FINISHED_TTL_MS = 30 * 60_000;
const IDLE_TTL_MS = 2 * 60 * 60_000;

@Injectable()
export class XoService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(XoService.name);
  private readonly games = new Map<string, XoGame>();
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly blocksService: BlocksService,
    private readonly chatGateway: ChatGateway,
    private readonly notificationService: NotificationService,
  ) {}

  onModuleInit() {
    this.cleanupTimer = setInterval(() => this.cleanup(), CLEANUP_INTERVAL_MS);
  }

  onModuleDestroy() {
    if (this.cleanupTimer) clearInterval(this.cleanupTimer);
  }

  // ---------- reads ----------

  async getSlotMates(slotId: string, userId: string) {
    await this.assertSlotParticipant(slotId, userId);
    const hidden = await this.blocksService.getHiddenUserIds(userId);

    const participants = await this.prisma.slotParticipant.findMany({
      where: { slotId, userId: { notIn: [userId, ...hidden] } },
      select: { user: { select: { id: true, username: true, avatarUrl: true } } },
      orderBy: { joinedAt: 'asc' },
    });

    return participants.map(({ user }) => ({
      ...user,
      busy: this.findActiveGameFor(user.id)?.status === 'PLAYING',
    }));
  }

  listMine(userId: string): XoGameView[] {
    return [...this.games.values()]
      .filter((game) => this.isRelevantTo(game, userId))
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((game) => this.toView(game, userId));
  }

  // ---------- actions ----------

  async create(userId: string, slotId: string, inviteeIds: string[]) {
    const slot = await this.prisma.slot.findUnique({
      where: { id: slotId },
      select: { id: true, title: true, endAt: true },
    });
    if (!slot || slot.endAt <= new Date()) {
      throw new NotFoundException('Slot not found or already ended');
    }
    await this.assertSlotParticipant(slotId, userId);

    if (inviteeIds.includes(userId)) {
      throw new BadRequestException('You cannot invite yourself');
    }

    const active = this.findActiveGameFor(userId);
    if (active?.status === 'PLAYING') {
      throw new ConflictException('Finish your current XO game first');
    }
    if (active && active.status === 'WAITING' && active.hostId === userId) {
      // Opening a new invitation replaces your previous one.
      this.finish(active, null, 'CANCELLED', 'CANCELLED');
    }

    const hidden = await this.blocksService.getHiddenUserIds(userId);
    const mates = await this.prisma.slotParticipant.findMany({
      where: { slotId, userId: { in: inviteeIds, notIn: hidden } },
      select: { userId: true },
    });
    if (mates.length !== inviteeIds.length) {
      throw new BadRequestException('You can only invite people who joined this Slot');
    }

    const users = await this.prisma.user.findMany({
      where: { id: { in: [userId, ...inviteeIds] } },
      select: { id: true, username: true, avatarUrl: true },
    });

    const game: XoGame = {
      id: randomUUID(),
      slotId,
      slotTitle: slot.title,
      slotEndAt: slot.endAt.getTime(),
      hostId: userId,
      opponentId: null,
      invitedIds: [...inviteeIds],
      declinedIds: new Set(),
      players: new Map(users.map((user) => [user.id, user])),
      board: Array<Cell>(9).fill(null),
      starter: 'X',
      turn: 'X',
      status: 'WAITING',
      winner: null,
      winLine: null,
      endReason: null,
      leftIds: new Set(),
      updatedAt: Date.now(),
    };
    this.games.set(game.id, game);

    const hostName = game.players.get(userId)?.username ?? 'Someone';
    await Promise.allSettled(
      inviteeIds.map((inviteeId) =>
        this.notificationService
          .createNotification({
            userId: inviteeId,
            actorId: userId,
            type: NotificationType.SLOT,
            // JOINED makes the existing bell-click route open /slot?slotId=…,
            // where the XO panel shows the invitation.
            action: NotificationAction.JOINED,
            title: 'XO invitation',
            message: `${hostName} invited you to play XO in "${slot.title}".`,
            data: { kind: 'xo-invite', gameId: game.id, slotId },
          })
          .catch((error: unknown) => {
            this.logger.error(
              'Could not send XO invitation notification',
              error instanceof Error ? error.stack : String(error),
            );
          }),
      ),
    );

    this.broadcast(game);
    return this.toView(game, userId);
  }

  async accept(gameId: string, userId: string) {
    const game = this.getGame(gameId);
    if (!game.invitedIds.includes(userId) || game.declinedIds.has(userId)) {
      throw new ForbiddenException('You were not invited to this game');
    }
    if (game.status !== 'WAITING' || game.opponentId) {
      // Joining closes as soon as one invited person accepts.
      throw new ConflictException('This game already has a player');
    }
    const active = this.findActiveGameFor(userId);
    if (active?.status === 'PLAYING') {
      throw new ConflictException('Finish your current XO game first');
    }
    await this.assertSlotParticipant(game.slotId, userId);

    if (active && active.status === 'WAITING' && active.hostId === userId) {
      this.finish(active, null, 'CANCELLED', 'CANCELLED');
    }

    game.opponentId = userId;
    game.status = 'PLAYING';
    game.updatedAt = Date.now();
    this.clearInvites(game, game.invitedIds);
    this.broadcast(game);
    return this.toView(game, userId);
  }

  decline(gameId: string, userId: string) {
    const game = this.getGame(gameId);
    if (!game.invitedIds.includes(userId)) {
      throw new ForbiddenException('You were not invited to this game');
    }
    if (game.status !== 'WAITING') {
      throw new ConflictException('This invitation is closed');
    }

    game.declinedIds.add(userId);
    game.updatedAt = Date.now();
    this.clearInvites(game, [userId]);

    if (game.invitedIds.every((id) => game.declinedIds.has(id))) {
      this.finish(game, null, 'DECLINED', 'CANCELLED');
    } else {
      this.broadcast(game);
    }
    return { declined: true };
  }

  move(gameId: string, userId: string, index: number) {
    const game = this.getGame(gameId);
    if (game.status !== 'PLAYING') {
      throw new ConflictException('This game is not in progress');
    }
    const mark = this.markOf(game, userId);
    if (!mark) {
      throw new ForbiddenException('You are not playing in this game');
    }
    if (game.turn !== mark) {
      throw new ConflictException('Wait for your turn');
    }
    if (game.board[index] !== null) {
      throw new BadRequestException('This square is already taken');
    }

    game.board[index] = mark;
    game.updatedAt = Date.now();

    const winLine = WIN_LINES.find((line) => line.every((cell) => game.board[cell] === mark));
    if (winLine) {
      game.winLine = winLine;
      this.finish(game, mark, 'WIN');
    } else if (game.board.every((cell) => cell !== null)) {
      this.finish(game, 'DRAW', 'DRAW');
    } else {
      game.turn = mark === 'X' ? 'O' : 'X';
      this.broadcast(game);
    }
    return this.toView(game, userId);
  }

  rematch(gameId: string, userId: string) {
    const game = this.getGame(gameId);
    if (!this.markOf(game, userId)) {
      throw new ForbiddenException('You are not playing in this game');
    }
    if (game.status !== 'FINISHED' || (game.endReason !== 'WIN' && game.endReason !== 'DRAW')) {
      throw new ConflictException('A new round can start only after a finished round');
    }

    game.starter = game.starter === 'X' ? 'O' : 'X';
    game.turn = game.starter;
    game.board = Array<Cell>(9).fill(null);
    game.winner = null;
    game.winLine = null;
    game.endReason = null;
    game.status = 'PLAYING';
    game.updatedAt = Date.now();
    this.broadcast(game);
    return this.toView(game, userId);
  }

  leave(gameId: string, userId: string) {
    const game = this.getGame(gameId);
    const mark = this.markOf(game, userId);

    if (game.status === 'WAITING') {
      if (game.hostId !== userId) {
        throw new ForbiddenException('Only the host can cancel this invitation');
      }
      this.finish(game, null, 'CANCELLED', 'CANCELLED');
      return { left: true };
    }

    if (game.status === 'PLAYING') {
      if (!mark) throw new ForbiddenException('You are not playing in this game');
      this.finish(game, mark === 'X' ? 'O' : 'X', 'LEFT');
      game.leftIds.add(userId);
      this.removeFor(game, userId);
      return { left: true };
    }

    // Finished or cancelled: just close it for this person.
    game.leftIds.add(userId);
    this.removeFor(game, userId);
    if (this.involvedIds(game).every((id) => game.leftIds.has(id) || !this.isRelevantTo(game, id))) {
      this.games.delete(game.id);
    }
    return { left: true };
  }

  // ---------- helpers ----------

  private getGame(gameId: string): XoGame {
    const game = this.games.get(gameId);
    if (!game) throw new NotFoundException('This XO game no longer exists');
    return game;
  }

  private async assertSlotParticipant(slotId: string, userId: string) {
    const participant = await this.prisma.slotParticipant.findUnique({
      where: { slotId_userId: { slotId, userId } },
      select: { id: true },
    });
    if (!participant) {
      throw new ForbiddenException('Only people who joined this Slot can play');
    }
  }

  private markOf(game: XoGame, userId: string): XoMark | null {
    if (userId === game.hostId) return 'X';
    if (userId === game.opponentId) return 'O';
    return null;
  }

  private findActiveGameFor(userId: string): XoGame | undefined {
    for (const game of this.games.values()) {
      if (game.status === 'PLAYING' && (game.hostId === userId || game.opponentId === userId)) return game;
    }
    for (const game of this.games.values()) {
      if (game.status === 'WAITING' && game.hostId === userId) return game;
    }
    return undefined;
  }

  private involvedIds(game: XoGame): string[] {
    return [game.hostId, ...game.invitedIds];
  }

  private isRelevantTo(game: XoGame, userId: string): boolean {
    if (game.leftIds.has(userId)) return false;
    if (userId === game.hostId || userId === game.opponentId) return true;
    // Invited people only see open invitations they have not declined.
    return game.status === 'WAITING' && game.invitedIds.includes(userId) && !game.declinedIds.has(userId);
  }

  private finish(game: XoGame, winner: XoMark | 'DRAW' | null, reason: XoEndReason, status: XoStatus = 'FINISHED') {
    if (game.status === 'WAITING') this.clearInvites(game, game.invitedIds);
    game.status = status;
    game.winner = winner;
    game.endReason = reason;
    game.updatedAt = Date.now();
    this.broadcast(game);
  }

  private toView(game: XoGame, viewerId: string): XoGameView {
    const player = (id: string): XoPlayer =>
      game.players.get(id) ?? { id, username: 'Player', avatarUrl: null };
    const myMark = this.markOf(game, viewerId);

    return {
      id: game.id,
      slotId: game.slotId,
      slotTitle: game.slotTitle,
      status: game.status,
      board: [...game.board],
      turn: game.turn,
      winner: game.winner,
      winLine: game.winLine,
      endReason: game.endReason,
      host: player(game.hostId),
      opponent: game.opponentId ? player(game.opponentId) : null,
      invited: game.invitedIds.map((id) => ({ ...player(id), declined: game.declinedIds.has(id) })),
      myMark,
      myRole: viewerId === game.hostId ? 'host' : myMark ? 'opponent' : game.status === 'WAITING' ? 'invited' : 'closed',
      updatedAt: new Date(game.updatedAt).toISOString(),
    };
  }

  // Sends each involved person their own view of the game, over the socket
  // rooms the chat gateway already keeps per user ("user:<id>").
  private broadcast(game: XoGame) {
    const server = this.chatGateway.server;
    if (!server) return;

    for (const userId of this.involvedIds(game)) {
      if (game.leftIds.has(userId)) continue;
      if (this.isRelevantTo(game, userId)) {
        server.to(`user:${userId}`).emit(UPDATE_EVENT, this.toView(game, userId));
      } else {
        // e.g. someone else accepted first: joining is closed for this person.
        server.to(`user:${userId}`).emit(REMOVED_EVENT, { id: game.id, reason: game.opponentId ? 'TAKEN' : game.endReason });
      }
    }
  }

  // Once joining is closed (accepted, declined, cancelled, expired), the
  // "invited you to play XO" notifications are removed so no dead invite stays in the bell.
  private clearInvites(game: XoGame, userIds: string[]) {
    if (userIds.length === 0) return;
    this.prisma.notification
      .deleteMany({ where: { userId: { in: userIds }, data: { path: ['gameId'], equals: game.id } } })
      .catch((error: unknown) => {
        this.logger.error(
          'Could not remove XO invitation notifications',
          error instanceof Error ? error.stack : String(error),
        );
      });
  }

  private removeFor(game: XoGame, userId: string) {
    this.chatGateway.server?.to(`user:${userId}`).emit(REMOVED_EVENT, { id: game.id, reason: 'LEFT' });
  }

  private cleanup() {
    const now = Date.now();
    for (const game of [...this.games.values()]) {
      const ended = game.status === 'FINISHED' || game.status === 'CANCELLED';
      if (ended && now - game.updatedAt > FINISHED_TTL_MS) {
        this.games.delete(game.id);
        continue;
      }
      if (!ended && (now >= game.slotEndAt || now - game.updatedAt > IDLE_TTL_MS)) {
        this.finish(game, null, 'EXPIRED', 'CANCELLED');
      }
    }
  }
}
