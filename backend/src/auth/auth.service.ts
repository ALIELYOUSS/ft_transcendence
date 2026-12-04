import {
    ConflictException,
    Injectable,
    NotFoundException,
    UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CreateAuthDto } from './dto/create-auth.dto';
import { UpdateAuthDto } from './dto/update-auth.dto';
import { GoogleUser } from './google/google.strategy';
import { createAccessToken, createRefreshToken, readUserIdFromRefreshToken } from './jwt/tokens';

// How much work bcrypt does when hashing. 10 is the usual default.
const SALT_ROUNDS = 10;

// The user fields we are allowed to send back to the browser.
// Never add password, refreshedToken or googleId here.
const publicUserFields = {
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
};

// Turns a list of interest names into the shape Prisma needs:
// "link the interest if it exists, otherwise create it".
function linkInterests(names: string[]) {
  return names.map(name => ({
    where: { name },
    create: { name },
  }));
}

// Prisma throws its own error codes. We turn the common ones into clear HTTP errors:
//   P2002 = unique value already used  -> 409 Conflict
//   P2025 = record not found           -> 404 Not Found
function handlePrismaError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      throw new ConflictException('That username or email is already taken');
    }
    if (error.code === 'P2025') {
      throw new NotFoundException('User not found');
    }
  }
  throw error;
}

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------------------------------------------------------------------------
  // Tokens
  // ---------------------------------------------------------------------------

  // Creates a new pair of tokens and saves a hash of the refresh token in the database.
  // Saving it lets us cancel it later (logout, password change).
  private async createTokens(userId: string) {
    const accessToken = createAccessToken(userId);
    const refreshToken = createRefreshToken(userId);

    const hashedRefreshToken = await bcrypt.hash(refreshToken, SALT_ROUNDS);
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshedToken: hashedRefreshToken },
    });

    return { accessToken, refreshToken };
  }

  async refresh(refreshToken: string) {
    const userId = readUserIdFromRefreshToken(refreshToken);
    if (!userId) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !user.refreshedToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // The token must match the one we saved, otherwise it was already used or cancelled.
    const isSameToken = await bcrypt.compare(refreshToken, user.refreshedToken);
    if (!isSameToken) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return this.createTokens(user.id);
  }

  // ---------------------------------------------------------------------------
  // Register / login / logout
  // ---------------------------------------------------------------------------

  async register(data: CreateAuthDto) {
    const emailTaken = await this.prisma.user.findUnique({ where: { email: data.email } });
    if (emailTaken) {
      throw new ConflictException('Email is already registered');
    }

    const usernameTaken = await this.prisma.user.findUnique({ where: { username: data.username } });
    if (usernameTaken) {
      throw new ConflictException('Username is already taken');
    }

    const hashedPassword = await bcrypt.hash(data.password, SALT_ROUNDS);

    try {
      return await this.prisma.user.create({
        data: {
          username: data.username,
          email: data.email,
          password: hashedPassword,
          interests: { connectOrCreate: linkInterests(data.interests) },
        },
        select: publicUserFields,
      });
    } catch (error) {
      // Still needed: two people could sign up with the same email at the same moment.
      handlePrismaError(error);
    }
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { ...publicUserFields, password: true },
    });

    // Google-only accounts have no password, so they cannot log in this way.
    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordCorrect = await bcrypt.compare(password, user.password);
    if (!isPasswordCorrect) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Two-factor authentication on: no login cookies yet. The controller sends a
    // short "waiting for the code" token instead, and POST /auth/2fa/login finishes.
    if (user.twoFactorEnabled) {
      return { twoFactorRequired: true as const, userId: user.id };
    }

    const tokens = await this.createTokens(user.id);

    // Remove the password before sending the user back.
    const { password: _password, ...publicUser } = user;
    return { twoFactorRequired: false as const, user: publicUser, ...tokens };
  }

  // Logs the user in once every check has passed (used after the 2FA code step).
  async startSession(userId: string) {
    const user = await this.getMe(userId);
    const tokens = await this.createTokens(userId);
    return { user, ...tokens };
  }

  async loginWithGoogle(googleUser: GoogleUser) {
    if (!googleUser.email) {
      throw new UnauthorizedException('Your Google account has no email address');
    }

    // 1. Look for someone who already used this Google account.
    let user = await this.prisma.user.findUnique({ where: { googleId: googleUser.googleId } });

    // 2. Otherwise look for someone who signed up with the same email.
    if (!user) {
      user = await this.prisma.user.findUnique({ where: { email: googleUser.email } });
    }

    if (user) {
      // Existing user: remember their Google id for next time.
      await this.prisma.user.update({
        where: { id: user.id },
        data: { googleId: googleUser.googleId },
      });
    } else {
      // New user: create an account. We add part of the Google id to the username
      // so two people called "John" don't clash.
      const baseName = googleUser.username || googleUser.email.split('@')[0];
      const username = `${baseName}-${googleUser.googleId.slice(-6)}`;

      user = await this.prisma.user.create({
        data: {
          username,
          email: googleUser.email,
          googleId: googleUser.googleId,
        },
      });
    }

    // Same rule as the password login: with 2FA on, the code is still needed.
    if (user.twoFactorEnabled) {
      return { twoFactorRequired: true as const, userId: user.id };
    }

    return { twoFactorRequired: false as const, ...(await this.createTokens(user.id)) };
  }

  // Deletes the saved refresh token so it can't be used again.
  // If the token is invalid there is nothing to cancel, so we just do nothing.
  async logout(refreshToken: string) {
    const userId = readUserIdFromRefreshToken(refreshToken);
    if (!userId) {
      return;
    }

    await this.prisma.user.updateMany({
      where: { id: userId },
      data: { refreshedToken: null },
    });
  }

  // Returns the logged-in user (safe fields only).
  // The token can still be valid after the account was deleted,
  // so a missing user means "not logged in" (401), not "not found".
  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: publicUserFields,
    });

    if (!user) {
      throw new UnauthorizedException('You must be logged in');
    }

    return user;
  }

  // ---------------------------------------------------------------------------
  // User account management
  // ---------------------------------------------------------------------------

  findAll() {
    return this.prisma.user.findMany({
      select: { id: true, email: true },
    });
  }

  findOne(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true },
    });
  }

  async update(id: string, data: UpdateAuthDto) {
    try {
      return await this.prisma.user.update({
        where: { id },
        data: {
          username: data.username,
          bio: data.bio,
          avatarUrl: data.avatarUrl,
          // Only touch interests if the client sent them.
          // "set: []" removes the old ones, then we link the new ones.
          interests: data.interests
            ? { set: [], connectOrCreate: linkInterests(data.interests) }
            : undefined,
        },
        select: publicUserFields,
      });
    } catch (error) {
      handlePrismaError(error);
    }
  }

  async changePassword(id: string, data: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { password: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // If the account already has a password, the user must prove they know it.
    // Google-only accounts have no password yet, so they can set one directly.
    if (user.password) {
      if (!data.currentPassword) {
        throw new UnauthorizedException('Current password is incorrect');
      }
      const isCorrect = await bcrypt.compare(data.currentPassword, user.password);
      if (!isCorrect) {
        throw new UnauthorizedException('Current password is incorrect');
      }
    }

    const hashedPassword = await bcrypt.hash(data.newPassword, SALT_ROUNDS);

    // Clearing the refresh token logs the user out everywhere else.
    await this.prisma.user.update({
      where: { id },
      data: { password: hashedPassword, refreshedToken: null },
    });
  }

  async remove(id: string) {
    try {
      await this.prisma.user.delete({ where: { id } });
    } catch (error) {
      handlePrismaError(error);
    }
  }
}
