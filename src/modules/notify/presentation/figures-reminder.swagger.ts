import { ApiProperty } from '@nestjs/swagger';
import { maxReminderTimes } from '../domain/figures-reminder';

export class FiguresReminderResponse {
  @ApiProperty() enabled: boolean;
  @ApiProperty({
    type: [String],
    maxItems: maxReminderTimes,
    example: ['17:00'],
  })
  times: string[];
  @ApiProperty() skipWeekends: boolean;
  @ApiProperty() adminSummary: boolean;
}

export class FiguresReminderOutcomeResponse {
  @ApiProperty() sent: number;
  @ApiProperty() failed: number;
  @ApiProperty({ type: String, enum: ['locked', 'weekend'], nullable: true })
  skipped: 'locked' | 'weekend' | null;
}
