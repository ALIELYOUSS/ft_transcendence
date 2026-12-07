import { Test, TestingModule } from '@nestjs/testing';
import { SlotsService } from './slots.service';
import { PrismaService } from '../prisma/prisma.service';
import { ChatService } from '../chat/chat.service';
import { ChatGateway } from '../chat/chat.gateway';
import { NotificationService } from '../notifications/notification.service';

describe('SlotsService', () => {
  let service: SlotsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SlotsService,
        { provide: PrismaService, useValue: { slot: { create: jest.fn() } } },
        {
          provide: ChatService,
          useValue: {
            openChat: jest.fn(),
            addParticipant: jest.fn(),
          },
        },
        {
          provide: ChatGateway,
          useValue: { removeUserFromRoom: jest.fn() },
        },
        {
          provide: NotificationService,
          useValue: { createNotification: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<SlotsService>(SlotsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
