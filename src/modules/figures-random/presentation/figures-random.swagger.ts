import { ApiProperty } from '@nestjs/swagger';

class FiguresRandomColumnResponse {
  @ApiProperty({ format: 'uuid' }) columnId: string;
  @ApiProperty() label: string;
  @ApiProperty({ type: String, nullable: true }) group: string | null;
  @ApiProperty({ enum: ['INTEGER', 'NUMBER'] }) type: 'INTEGER' | 'NUMBER';
  @ApiProperty({ type: Number, nullable: true }) ruleMin: number | null;
  @ApiProperty({ type: Number, nullable: true }) ruleMax: number | null;
  @ApiProperty() enabled: boolean;
  @ApiProperty({ type: Number, nullable: true }) min: number | null;
  @ApiProperty({ type: Number, nullable: true }) max: number | null;
}

export class FiguresRandomResponse {
  @ApiProperty({ type: String, nullable: true }) autoTime: string | null;
  @ApiProperty({ type: [Number] }) weekdays: number[];
  @ApiProperty({ type: String, format: 'date', nullable: true }) lastRun:
    string | null;
  @ApiProperty({ type: [FiguresRandomColumnResponse] })
  columns: FiguresRandomColumnResponse[];
}

export class FiguresRandomRunResponse {
  @ApiProperty() filled: number;
}
