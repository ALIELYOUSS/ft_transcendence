import { XoService } from './xo.service';

// Slot "s1" has members host, bob, cara. dave is not a member.
const SLOT = 's1';
const members = new Set(['host', 'bob', 'cara']);

function setup(hidden: string[] = []) {
  const emitted: { room: string; event: string; payload: any }[] = [];
  const server = {
    to: (room: string) => ({
      emit: (event: string, payload: unknown) => emitted.push({ room, event, payload }),
    }),
  };
  const prisma = {
    slot: {
      findUnique: jest.fn().mockResolvedValue({ id: SLOT, title: 'Picnic', endAt: new Date(Date.now() + 3_600_000) }),
    },
    slotParticipant: {
      findUnique: jest.fn(({ where }) =>
        Promise.resolve(members.has(where.slotId_userId.userId) ? { id: 'p' } : null),
      ),
      findMany: jest.fn(({ where }) =>
        Promise.resolve(
          (where.userId.in as string[])
            .filter((id) => members.has(id) && !(where.userId.notIn as string[]).includes(id))
            .map((userId) => ({ userId })),
        ),
      ),
    },
    notification: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
    user: {
      findMany: jest.fn(({ where }) =>
        Promise.resolve((where.id.in as string[]).map((id) => ({ id, username: id, avatarUrl: null }))),
      ),
    },
  };
  const notifications = { createNotification: jest.fn().mockResolvedValue({}) };
  const service = new XoService(
    prisma as any,
    { getHiddenUserIds: jest.fn().mockResolvedValue(hidden) } as any,
    { server } as any,
    notifications as any,
  );
  return { service, emitted, notifications, prisma };
}

describe('XoService', () => {
  it('notifies every invitee, and the first to accept closes joining', async () => {
    const { service, emitted, notifications } = setup();
    const game = await service.create('host', SLOT, ['bob', 'cara']);

    expect(notifications.createNotification).toHaveBeenCalledTimes(2);
    expect(notifications.createNotification.mock.calls[0][0]).toMatchObject({
      userId: 'bob',
      type: 'SLOT',
      data: { kind: 'xo-invite', gameId: game.id, slotId: SLOT },
    });
    expect(service.listMine('cara')).toHaveLength(1);

    emitted.length = 0;
    const accepted = await service.accept(game.id, 'bob');
    expect(accepted.status).toBe('PLAYING');
    expect(accepted.myMark).toBe('O');

    // cara is told the game is taken and can no longer join.
    expect(emitted).toContainEqual({ room: 'user:cara', event: 'slotXo:removed', payload: { id: game.id, reason: 'TAKEN' } });
    expect(service.listMine('cara')).toHaveLength(0);
    await expect(service.accept(game.id, 'cara')).rejects.toThrow('already has a player');
  });

  it('removes the invitation notifications once joining closes', async () => {
    const { service, prisma } = setup();
    const game = await service.create('host', SLOT, ['bob', 'cara']);
    await service.accept(game.id, 'bob');

    expect(prisma.notification.deleteMany).toHaveBeenCalledWith({
      where: { userId: { in: ['bob', 'cara'] }, data: { path: ['gameId'], equals: game.id } },
    });
  });

  it('enforces turns and detects a win', async () => {
    const { service } = setup();
    const { id } = await service.create('host', SLOT, ['bob']);
    await service.accept(id, 'bob');

    expect(() => service.move(id, 'bob', 0)).toThrow('Wait for your turn');
    service.move(id, 'host', 0);
    expect(() => service.move(id, 'host', 1)).toThrow('Wait for your turn');
    expect(() => service.move(id, 'bob', 0)).toThrow('already taken');
    service.move(id, 'bob', 3);
    service.move(id, 'host', 1);
    service.move(id, 'bob', 4);
    const end = service.move(id, 'host', 2);

    expect(end).toMatchObject({ status: 'FINISHED', winner: 'X', endReason: 'WIN', winLine: [0, 1, 2] });
    expect(() => service.move(id, 'bob', 5)).toThrow('not in progress');

    // New round: O starts this time.
    const round = service.rematch(id, 'bob');
    expect(round).toMatchObject({ status: 'PLAYING', turn: 'O', board: Array(9).fill(null) });
  });

  it('detects a draw', async () => {
    const { service } = setup();
    const { id } = await service.create('host', SLOT, ['bob']);
    await service.accept(id, 'bob');
    // X O X / X O O / O X X
    const moves: [string, number][] = [
      ['host', 0], ['bob', 1], ['host', 2], ['bob', 4], ['host', 3],
      ['bob', 5], ['host', 7], ['bob', 6], ['host', 8],
    ];
    let last;
    for (const [user, index] of moves) last = service.move(id, user, index);
    expect(last).toMatchObject({ status: 'FINISHED', winner: 'DRAW' });
  });

  it('gives the win to the other player when someone leaves', async () => {
    const { service } = setup();
    const { id } = await service.create('host', SLOT, ['bob']);
    await service.accept(id, 'bob');
    service.leave(id, 'bob');

    expect(service.listMine('host')[0]).toMatchObject({ status: 'FINISHED', winner: 'X', endReason: 'LEFT' });
    expect(service.listMine('bob')).toHaveLength(0);
  });

  it('cancels when everyone declines', async () => {
    const { service } = setup();
    const { id } = await service.create('host', SLOT, ['bob', 'cara']);
    service.decline(id, 'bob');
    expect(service.listMine('host')[0].status).toBe('WAITING');
    service.decline(id, 'cara');
    expect(service.listMine('host')[0]).toMatchObject({ status: 'CANCELLED', endReason: 'DECLINED' });
  });

  it('only allows inviting members of the Slot who are not blocked', async () => {
    await expect(setup().service.create('host', SLOT, ['dave'])).rejects.toThrow('joined this Slot');
    await expect(setup(['bob']).service.create('host', SLOT, ['bob'])).rejects.toThrow('joined this Slot');
    await expect(setup().service.create('dave', SLOT, ['bob'])).rejects.toThrow('Only people who joined');
    await expect(setup().service.create('host', SLOT, ['host'])).rejects.toThrow('yourself');
  });

  it('does not let outsiders move', async () => {
    const { service } = setup();
    const { id } = await service.create('host', SLOT, ['bob', 'cara']);
    await service.accept(id, 'bob');
    expect(() => service.move(id, 'cara', 0)).toThrow('not playing');
  });
});
