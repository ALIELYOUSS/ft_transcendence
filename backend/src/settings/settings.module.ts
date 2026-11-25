import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';

import { AccountService } from './account/account.service';
import { PrivacyService } from './privacy/privacy.service';
import { NotificationsService } from './notifications/notifications.service';
import { ProfileService } from './profile/profile.service';
import { SecurityService } from './security/security.service';

import { Accountcontroller } from './account/account.controller';
import { Privacycontroller } from './privacy/privacy.controller';
import { Notificationscontroller } from './notifications/notifications.controller';
import { Profilecontroller } from './profile/profile.controller';
import { Securitycontroller } from './security/security.controller';


@Module ({
    imports: [PrismaModule],
    controllers: [Accountcontroller, Profilecontroller, Notificationscontroller, Securitycontroller, Privacycontroller],
    providers: [ProfileService, SecurityService, NotificationsService, PrivacyService, AccountService]
})
export class SettingsModule {}