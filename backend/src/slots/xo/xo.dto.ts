import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsInt, IsUUID, Max, Min } from 'class-validator';

export class CreateXoGameDto {
  @IsUUID()
  slotId: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  inviteeIds: string[];
}

export class XoMoveDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(8)
  index: number;
}
