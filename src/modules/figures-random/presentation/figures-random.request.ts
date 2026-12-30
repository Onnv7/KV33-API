import { ApiProperty } from '@nestjs/swagger';
import { Allow } from 'class-validator';
import type {
  RandomColumnConfig,
  RandomSettingsInput,
} from '../domain/figures-random';

class FiguresRandomColumnRequest implements RandomColumnConfig {
  @ApiProperty({ type: String, format: 'uuid' })
  columnId: string;

  @ApiProperty()
  enabled: boolean;

  @ApiProperty({ type: Number, nullable: true })
  min: number | null;

  @ApiProperty({ type: Number, nullable: true })
  max: number | null;
}

export class SaveFiguresRandomRequest implements RandomSettingsInput {
  @ApiProperty({ type: String, nullable: true, example: '17:30' })
  @Allow()
  autoTime: string | null;

  @ApiProperty({ type: [Number], example: [1, 2, 3, 4, 5, 6] })
  @Allow()
  weekdays: number[];

  @ApiProperty({ type: [FiguresRandomColumnRequest] })
  @Allow()
  columns: FiguresRandomColumnRequest[];
}
