import { UserContextService } from '../prompts/user-context.js';

// The type returned by getSocialContext().
export type SocialContext = Awaited<
  ReturnType<UserContextService['getSocialContext']>
>;

// One slot from the openSlots array.
export type Slot = SocialContext['openSlots'][number];

// A slot after adding its ranking information.
export type RankedSlot = Slot & {
  interestScore: number;
  finalScore: number;
  aiReason: string;
};

// SocialContext, but with ranked slots instead of ordinary slots.
export type RankedSocialContext = Omit<
  SocialContext,
  'openSlots'
> & {
  openSlots: RankedSlot[];
};

// Expected structure of Gemini's ranking response.
export type AIRanking = {
  id: string;
  interestScore: number;
  reason?: string;
};

// Structure of a slot card sent to the frontend.
export type SlotCard = {
  id: string;
  title: string;
  location: string;
  host: string;
  spotsLeft?: number;
  joinable: boolean;
};
