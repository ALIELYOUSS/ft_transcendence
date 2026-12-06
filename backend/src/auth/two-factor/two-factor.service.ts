import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import * as QRCode from 'qrcode';
import { PrismaService } from '../../prisma/prisma.service';
import { buildOtpAuthUrl, findTotpTimeStep, generateTotpSecret } from './totp';

const RECOVERY_CODE_COUNT = 8;
const SALT_ROUNDS = 10;

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 5 * 60 * 1000;

type FailedAttempts = { count: number; lockedUntil: number };

type TwoFactorUser = {
  id: string;
  twoFactorSecret: string | null;
  twoFactorRecoveryCodes: string[];
  twoFactorLastUsedStep: number | null;
};

const twoFactorFields = {
  id: true,
  email: true,
  twoFactorEnabled: true,
  twoFactorSecret: true,
  twoFactorRecoveryCodes: true,
  twoFactorLastUsedStep: true,
};

function normalizeRecoveryCode(code: string): string {
  return code.toLowerCase().replace(/[^0-9a-f]/g, '');
}

function generateRecoveryCode(): string {
  const hex = randomBytes(5).toString('hex');
  return `${hex.slice(0, 5)}-${hex.slice(5)}`;
}

@Injectable()
export class TwoFactorService {
  private readonly failedAttempts = new Map<string, FailedAttempts>();

  constructor(private readonly prisma: PrismaService) {}

  async setup(userId: string) {
    const user = await this.findUser(userId);
    if (user.twoFactorEnabled) {
      throw new ConflictException('Two-factor authentication is already enabled');
    }

    const secret = generateTotpSecret();
    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorSecret: secret, twoFactorRecoveryCodes: [], twoFactorLastUsedStep: null },
    });

    const otpauthUrl = buildOtpAuthUrl(secret, user.email);
    const qrCode = await QRCode.toDataURL(otpauthUrl);

    return { secret, otpauthUrl, qrCode };
  }

  async enable(userId: string, code: string) {
    const user = await this.findUser(userId);
    if (user.twoFactorEnabled) {
      throw new ConflictException('Two-factor authentication is already enabled');
    }
    if (!user.twoFactorSecret) {
      throw new BadRequestException('Start the two-factor setup first');
    }

    await this.checkCode(user, code, { allowRecoveryCode: false, duringLogin: false });

    const recoveryCodes = Array.from({ length: RECOVERY_CODE_COUNT }, generateRecoveryCode);
    const hashedCodes = await Promise.all(
      recoveryCodes.map((recoveryCode) => bcrypt.hash(normalizeRecoveryCode(recoveryCode), SALT_ROUNDS)),
    );

    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnabled: true, twoFactorRecoveryCodes: hashedCodes },
    });

    return { recoveryCodes };
  }

  async disable(userId: string, code: string) {
    const user = await this.findUser(userId);
    if (!user.twoFactorEnabled) {
      throw new BadRequestException('Two-factor authentication is not enabled');
    }

    await this.checkCode(user, code, { allowRecoveryCode: true, duringLogin: false });

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        twoFactorEnabled: false,
        twoFactorSecret: null,
        twoFactorRecoveryCodes: [],
        twoFactorLastUsedStep: null,
      },
    });
  }

  async verifyLoginCode(userId: string, code: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: twoFactorFields });
    if (!user || !user.twoFactorEnabled) {
      throw new UnauthorizedException('Your sign-in has expired. Please sign in again.');
    }

    await this.checkCode(user, code, { allowRecoveryCode: true, duringLogin: true });
  }

  private async checkCode(
    user: TwoFactorUser,
    rawCode: string,
    options: { allowRecoveryCode: boolean; duringLogin: boolean },
  ) {
    this.throwIfLocked(user.id);

    const code = rawCode.replace(/\s/g, '');
    const isValid =
      (await this.useAppCode(user, code)) || (options.allowRecoveryCode && (await this.useRecoveryCode(user, code)));

    if (!isValid) {
      this.recordFailure(user.id);
      throw options.duringLogin
        ? new UnauthorizedException('Invalid verification code')
        : new BadRequestException('Invalid verification code');
    }

    this.failedAttempts.delete(user.id);
  }

  private async useAppCode(user: TwoFactorUser, code: string): Promise<boolean> {
    if (!user.twoFactorSecret) {
      return false;
    }

    const step = findTotpTimeStep(user.twoFactorSecret, code);
    if (step === null) {
      return false;
    }

    const result = await this.prisma.user.updateMany({
      where: {
        id: user.id,
        OR: [{ twoFactorLastUsedStep: null }, { twoFactorLastUsedStep: { lt: step } }],
      },
      data: { twoFactorLastUsedStep: step },
    });
    return result.count === 1;
  }

  private async useRecoveryCode(user: TwoFactorUser, code: string): Promise<boolean> {
    const normalized = normalizeRecoveryCode(code);
    if (normalized.length !== 10) {
      return false;
    }

    for (const hash of user.twoFactorRecoveryCodes) {
      if (await bcrypt.compare(normalized, hash)) {
        const result = await this.prisma.user.updateMany({
          where: { id: user.id, twoFactorRecoveryCodes: { has: hash } },
          data: { twoFactorRecoveryCodes: user.twoFactorRecoveryCodes.filter((saved) => saved !== hash) },
        });
        return result.count === 1;
      }
    }
    return false;
  }

  private throwIfLocked(userId: string) {
    const attempts = this.failedAttempts.get(userId);
    if (attempts && attempts.lockedUntil > Date.now()) {
      throw new HttpException(
        'Too many wrong codes. Please wait a few minutes and try again.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private recordFailure(userId: string) {
    const count = (this.failedAttempts.get(userId)?.count ?? 0) + 1;

    if (count >= MAX_FAILED_ATTEMPTS) {
      this.failedAttempts.set(userId, { count: 0, lockedUntil: Date.now() + LOCK_DURATION_MS });
    } else {
      this.failedAttempts.set(userId, { count, lockedUntil: 0 });
    }
  }

  private async findUser(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: twoFactorFields });
    if (!user) {
      throw new UnauthorizedException('You must be logged in');
    }
    return user;
  }
}
