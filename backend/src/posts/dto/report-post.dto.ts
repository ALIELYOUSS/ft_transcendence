import { IsIn, IsString } from 'class-validator';

export const REPORT_REASONS = [
  'Spam',
  'Harassment',
  'False information',
  'Other',
] as const;

export class ReportPostDto {
  @IsString()
  @IsIn(REPORT_REASONS)
  reason: string;
}