import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class CreateSlotDto {
  @ApiProperty()
  @IsString()
  @MaxLength(70)
  title: string;

  @ApiProperty({ required: false, default: '' })
  @IsString()
  @MaxLength(80)
  @IsOptional()
  location?: string;

  @ApiProperty({ required: false, default: 'General' })
  @IsString()
  @MaxLength(40)
  @IsOptional()
  category?: string;

  @ApiProperty()
  @IsInt()
  @Min(1)
  @Max(1000)
  capacityTarget: number;

  @ApiProperty({ example: '2026-11-17T10:00:00.000Z' })
  @IsDateString()
  startAt: string;

  @ApiProperty({ example: '2026-11-17T11:00:00.000Z' })
  @IsDateString()
  endAt: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  hostId?: string;
}
