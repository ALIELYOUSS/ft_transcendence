import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsNumber, IsObject, IsOptional, IsString, IsUUID, Max, MaxLength, Min, ValidateNested } from 'class-validator';

export class Place {
  @ApiProperty()
  @IsString()
  @MaxLength(80)
  name: string;

  @ApiProperty({ minimum: -180, maximum: 180 })
  @IsNumber()
  @Min(-180)
  @Max(180)
  x: number;

  @ApiProperty({ minimum: -90, maximum: 90 })
  @IsNumber()
  @Min(-90)
  @Max(90)
  y: number;
}

export class CreateSlotDto {
  @ApiProperty()
  @IsString()
  @MaxLength(70)
  title: string;

  @ApiProperty({ type: Place })
  @IsObject()
  @ValidateNested()
  @Type(() => Place)
  location: Place;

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
