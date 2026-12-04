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

// Everything about two-factor authentication (2FA) with an authenticator app.
//
// Turning it on (from Settings > Security):
//   1. setup()  : make a new secret, save it (not active yet), return a QR code
//   2. the user scans the QR code with their app
//   3. enable() : the user types the 6-digit code -> proves the app is set up correctly
//                 -> 2FA is on, and the user gets 8 one-time recovery codes
//
// Signing in when it is on: see AuthController.login and TwoFactorController.login.
// Turning it off: disable(), with a code from the app or a recovery code.

const RECOVERY_CODE_COUNT = 8;
const SALT_ROUNDS = 10;

// Brute-force protection: a 6-digit code has only 1,000,000 possibilities, so we stop
// a user's code checks after 5 wrong codes in a row, for 5 minutes.
// Kept in memory: it resets when the backend restarts, which is fine for one server.
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 5 * 60 * 1000;

type FailedAttempts = { count: number; lockedUntil: number };

// The fields needed to check a code.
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

// Recovery codes look like "3f9a1-c07be": 10 random hex characters with a dash to read
// them easily. Users may type them with or without the dash, in any case.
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

  // ---------------------------------------------------------------------------
  // Turning 2FA on and off
  // ---------------------------------------------------------------------------

  async setup(userId: string) {
    const user = await this.findUser(userId);
    if (user.twoFactorEnabled) {
      throw new ConflictException('Two-factor authentication is already enabled');
    }

    // A new secret each time: calling setup again simply replaces an unfinished one.
    const secret = generateTotpSecret();
    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorSecret: secret, twoFactorRecoveryCodes: [], twoFactorLastUsedStep: null },
    });

    const otpauthUrl = buildOtpAuthUrl(secret, user.email);
    // A PNG image as a "data:" URL, so the frontend can show it with a plain <img>.
    const qrCode = await QRCode.toDataURL(otpauthUrl);

    // The secret is also returned for people who cannot scan (they type it in the app).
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

    // Only an app code here (no recovery codes exist yet).
    await this.checkCode(user, code, { allowRecoveryCode: false, duringLogin: false });

    const recoveryCodes = Array.from({ length: RECOVERY_CODE_COUNT }, generateRecoveryCode);
    // Saved hashed, like passwords: a database leak does not reveal them.
    const hashedCodes = await Promise.all(
      recoveryCodes.map(recoveryCode => bcrypt.hash(normalizeRecoveryCode(recoveryCode), SALT_ROUNDS))
    );

    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnabled: true, twoFactorRecoveryCodes: hashedCodes },
    });

    // The only time the recovery codes are shown in clear text.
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

  // ---------------------------------------------------------------------------
  // Signing in
  // ---------------------------------------------------------------------------

  // Second step of the login: throws if the code is wrong.
  async verifyLoginCode(userId: string, code: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: twoFactorFields });
    if (!user || !user.twoFactorEnabled) {
      throw new UnauthorizedException('Your sign-in has expired. Please sign in again.');
    }

    await this.checkCode(user, code, { allowRecoveryCode: true, duringLogin: true });
  }

  // ---------------------------------------------------------------------------
  // Checking a code
  // ---------------------------------------------------------------------------

  // A wrong code is 401 during the login (not logged in yet), but 400 for a logged-in
  // user: the frontend's apiFetch() reads 401 as "session expired" and would refresh
  // and send the same wrong code a second time.
  private async checkCode(
    user: TwoFactorUser,
    rawCode: string,
    options: { allowRecoveryCode: boolean; duringLogin: boolean }
  ) {
    this.throwIfLocked(user.id);

    const code = rawCode.replace(/\s/g, '');
    const isValid =
      (await this.useAppCode(user, code)) ||
      (options.allowRecoveryCode && (await this.useRecoveryCode(user, code)));

    if (!isValid) {
      this.recordFailure(user.id);
      throw options.duringLogin
        ? new UnauthorizedException('Invalid verification code')
        : new BadRequestException('Invalid verification code');
    }

    this.failedAttempts.delete(user.id);
  }

  // A 6-digit code from the authenticator app.
  private async useAppCode(user: TwoFactorUser, code: string): Promise<boolean> {
    if (!user.twoFactorSecret) {
      return false;
    }

    const step = findTotpTimeStep(user.twoFactorSecret, code);
    if (step === null) {
      return false;
    }

    // Each code works only once: we save its time step and refuse that step (and older
    // ones) next time. Without this, someone who sees a code could reuse it for ~1 minute.
    // The check is inside the UPDATE itself, so two requests at the same moment cannot
    // both use the same code.
    const result = await this.prisma.user.updateMany({
      where: {
        id: user.id,
        OR: [{ twoFactorLastUsedStep: null }, { twoFactorLastUsedStep: { lt: step } }],
      },
      data: { twoFactorLastUsedStep: step },
    });
    return result.count === 1;
  }

  // A one-time recovery code, for users who lost their phone. Deleted once used.
  private async useRecoveryCode(user: TwoFactorUser, code: string): Promise<boolean> {
    const normalized = normalizeRecoveryCode(code);
    if (normalized.length !== 10) {
      return false;
    }

    for (const hash of user.twoFactorRecoveryCodes) {
      if (await bcrypt.compare(normalized, hash)) {
        // Remove it, only if it is still there (protects against two uses at once).
        const result = await this.prisma.user.updateMany({
          where: { id: user.id, twoFactorRecoveryCodes: { has: hash } },
          data: { twoFactorRecoveryCodes: user.twoFactorRecoveryCodes.filter(saved => saved !== hash) },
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
        HttpStatus.TOO_MANY_REQUESTS
      );
    }
  }

  private recordFailure(userId: string) {
    const count = (this.failedAttempts.get(userId)?.count ?? 0) + 1;

    if (count >= MAX_FAILED_ATTEMPTS) {
      // Lock, and start counting from 0 again once the lock is over.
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
