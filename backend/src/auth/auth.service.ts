import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CreateAuthDto } from './dto/create-auth.dto';
import { UpdateAuthDto } from './dto/update-auth.dto';
import { emailMatches, normalizeEmail } from './email';
import { GoogleEmailInUseException } from './google/google-email-in-use.exception';
import { GoogleEmailUnverifiedException } from './google/google-email-unverified.exception';
import { GoogleUser } from './google/google.strategy';
import { createAccessToken, createRefreshToken, readRefreshToken } from './jwt/tokens';
import { rm } from 'fs/promises';
import { join } from 'path';
import { EventEmitter2 } from '@nestjs/event-emitter';
const SALT_ROUNDS = 10;
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('no-account-has-this-password', SALT_ROUNDS);
const REFRESH_SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export const publicUserFields = {
  id: true,
  username: true,
  email: true,
  bio: true,
  avatarUrl: true,
  role: true,
  twoFactorEnabled: true,
  createdAt: true,
  updatedAt: true,
  interests: { select: { name: true } },
} satisfies Prisma.UserSelect;

export function linkInterests(names: string[]) {
  return names.map((name) => ({ where: { name }, create: { name } }));
}

export function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function isSameHash(a: string, b: string): boolean {
  const bufferA = Buffer.from(a, 'hex');
  const bufferB = Buffer.from(b, 'hex');
  return bufferA.length === bufferB.length && timingSafeEqual(bufferA, bufferB);
}

function usernameFromGoogle(googleUser: GoogleUser & { email: string }): string {
  const source = googleUser.username || googleUser.email.split('@')[0];
  const cleaned = source
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 13);
  return cleaned.length >= 3 ? cleaned : 'user';
}

// Usernames are compared without case, so "Ali" and "ali" cannot both exist
// (two profiles that look the same would make impersonation easy).
function usernameMatches(username: string) {
  return { equals: username, mode: 'insensitive' as const };
}

function handlePrismaError(error: unknown): never {
  if (isUniqueConstraintError(error)) {
    throw new ConflictException('That username or email is already taken');
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
    throw new NotFoundException('User not found');
  }
  throw error;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private async createTokens(userId: string) {
    const sessionId = randomUUID();
    const refreshToken = createRefreshToken(userId, sessionId);

    await this.prisma.$transaction([
      this.prisma.refreshSession.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } }),
      this.prisma.refreshSession.create({
        data: {
          id: sessionId,
          userId,
          tokenHash: hashToken(refreshToken),
          expiresAt: new Date(Date.now() + REFRESH_SESSION_DURATION_MS),
        },
      }),
    ]);

    return { accessToken: createAccessToken(userId), refreshToken };
  }

  async refresh(refreshToken: string) {
    const token = readRefreshToken(refreshToken);
    if (!token) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const session = await this.prisma.refreshSession.findUnique({ where: { id: token.sessionId } });
    if (
      !session ||
      session.userId !== token.userId ||
      session.expiresAt < new Date() ||
      !isSameHash(session.tokenHash, hashToken(refreshToken))
    ) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const newRefreshToken = createRefreshToken(token.userId, session.id);
    const { count } = await this.prisma.refreshSession.updateMany({
      where: { id: session.id, tokenHash: session.tokenHash },
      data: {
        tokenHash: hashToken(newRefreshToken),
        expiresAt: new Date(Date.now() + REFRESH_SESSION_DURATION_MS),
      },
    });
    if (count === 0) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return { accessToken: createAccessToken(token.userId), refreshToken: newRefreshToken };
  }

  async logout(refreshToken: string) {
    const token = readRefreshToken(refreshToken);
    if (!token) {
      return;
    }
    await this.prisma.refreshSession.deleteMany({
      where: { id: token.sessionId, userId: token.userId },
    });
    this.eventEmitter.emit('auth.user.invalidated', {
      userId: token.userId,
    });
  }

  async startSession(userId: string) {
    const user = await this.getMe(userId);
    const tokens = await this.createTokens(userId);
    return { user, ...tokens };
  }

  async register(data: CreateAuthDto) {
    const email = normalizeEmail(data.email);

    const emailTaken = await this.prisma.user.findFirst({
      where: { email: emailMatches(email) },
      select: { id: true },
    });
    if (emailTaken) {
      throw new ConflictException('Email is already registered');
    }

    const usernameTaken = await this.prisma.user.findFirst({
      where: { username: usernameMatches(data.username) },
      select: { id: true },
    });
    if (usernameTaken) {
      throw new ConflictException('Username is already taken');
    }

    const hashedPassword = await bcrypt.hash(data.password, SALT_ROUNDS);

    try {
      return await this.prisma.user.create({
        data: {
          username: data.username,
          email,
          password: hashedPassword,
          interests: { connectOrCreate: linkInterests(data.interests) },
        },
        select: publicUserFields,
      });
    } catch (error) {
      handlePrismaError(error);
    }
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findFirst({
      where: { email: emailMatches(email) },
      orderBy: { createdAt: 'asc' },
      select: { ...publicUserFields, password: true },
    });

    const isPasswordCorrect = await bcrypt.compare(password, user?.password ?? DUMMY_PASSWORD_HASH);
    if (!user || !user.password || !isPasswordCorrect) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.twoFactorEnabled) {
      return { twoFactorRequired: true as const, userId: user.id };
    }

    const tokens = await this.createTokens(user.id);
    const { password: _password, ...publicUser } = user;
    return { twoFactorRequired: false as const, user: publicUser, ...tokens };
  }

  async loginWithGoogle(googleUser: GoogleUser) {
    if (!googleUser.email) {
      throw new UnauthorizedException('Your Google account has no email address');
    }
    if (!googleUser.emailVerified) {
      throw new GoogleEmailUnverifiedException();
    }
    const email = normalizeEmail(googleUser.email);

    let user = await this.prisma.user.findUnique({ where: { googleId: googleUser.googleId } });

    if (!user) {
      const emailOwner = await this.prisma.user.findFirst({
        where: { email: emailMatches(email) },
        select: { id: true },
      });
      // Never link Google to an existing account found only by its email: that email
      // was typed at signup (or in Settings) and never verified, so linking would let
      // whoever created the account keep a password into the Google user's account.
      if (emailOwner) {
        throw new GoogleEmailInUseException();
      }
    }

    if (!user) {
      user = await this.createGoogleUser({ ...googleUser, email });
    }

    if (user.twoFactorEnabled) {
      return { twoFactorRequired: true as const, userId: user.id };
    }

    return { twoFactorRequired: false as const, ...(await this.createTokens(user.id)) };
  }

  private async createGoogleUser(googleUser: GoogleUser & { email: string }) {
    const base = usernameFromGoogle(googleUser);
    const candidates = [
      `${base}_${googleUser.googleId.slice(-6)}`,
      `${base}_${randomBytes(3).toString('hex')}`,
      `${base}_${randomBytes(3).toString('hex')}`,
    ];

    for (const username of candidates) {
      const usernameTaken = await this.prisma.user.findFirst({
        where: { username: usernameMatches(username) },
        select: { id: true },
      });
      if (usernameTaken) {
        continue;
      }
      try {
        return await this.prisma.user.create({
          data: { username, email: googleUser.email, googleId: googleUser.googleId },
        });
      } catch (error) {
        if (!isUniqueConstraintError(error)) {
          throw error;
        }
        const existing = await this.prisma.user.findFirst({
          where: { OR: [{ googleId: googleUser.googleId }, { email: googleUser.email }] },
        });
        if (existing) {
          return existing;
        }
      }
    }
    throw new ConflictException('Could not create a username for this Google account');
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { ...publicUserFields, password: true },
    });
    if (!user) {
      throw new UnauthorizedException('You must be logged in');
    }

    const { password, ...publicUser } = user;
    return { ...publicUser, hasPassword: password !== null };
  }

  findAll() {
    return this.prisma.user.findMany({ select: { id: true, email: true } });
  }

  findOne(id: string) {
    return this.prisma.user.findUnique({ where: { id }, select: { id: true, email: true } });
  }

  async update(id: string, data: UpdateAuthDto) {
    if (data.username) {
      const usernameTaken = await this.prisma.user.findFirst({
        where: { username: usernameMatches(data.username), id: { not: id } },
        select: { id: true },
      });
      if (usernameTaken) {
        throw new ConflictException('Username is already taken');
      }
    }

    try {
      return await this.prisma.user.update({
        where: { id },
        data: {
          username: data.username,
          bio: data.bio,
          interests: data.interests
            ? { set: [], connectOrCreate: linkInterests(data.interests.map((name) => name.trim())) }
            : undefined,
        },
        select: publicUserFields,
      });
    } catch (error) {
      handlePrismaError(error);
    }
  }

  async changePassword(id: string, data: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: { password: true } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.password) {
      const isCorrect = data.currentPassword ? await bcrypt.compare(data.currentPassword, user.password) : false;
      if (!isCorrect) {
        throw new BadRequestException('Current password is incorrect');
      }
    }

    const hashedPassword = await bcrypt.hash(data.newPassword, SALT_ROUNDS);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id }, data: { password: hashedPassword } }),
      this.prisma.refreshSession.deleteMany({ where: { userId: id } }),
    ]);
    this.eventEmitter.emit('auth.user.invalidated', { userId: id });
  }

  async remove(id: string) {
    try {
      // The database deletes the rows by cascade, but not the files on disk. Read their
      // names first: the user's own files, and the chat files of the Slots they host.
      const [files] = await this.prisma.$transaction([
        this.prisma.uploadedFile.findMany({
          where: { OR: [{ ownerId: id }, { chat: { slot: { hostId: id } } }] },
          select: { storageKey: true },
        }),
        this.prisma.user.delete({ where: { id } }),
      ]);
      this.eventEmitter.emit('auth.user.invalidated', { userId: id });
      await this.deleteFilesFromDisk(files.map((file) => file.storageKey));
    } catch (error) {
      handlePrismaError(error);
    }
  }

  private async deleteFilesFromDisk(storageKeys: string[]) {
    const results = await Promise.allSettled(
      storageKeys.map((storageKey) => rm(join(process.cwd(), 'uploads', storageKey), { force: true })),
    );
    const failed = results.filter((result) => result.status === 'rejected').length;
    if (failed > 0) {
      this.logger.error(`Could not delete ${failed} file(s) of a deleted account`);
    }
  }
}
