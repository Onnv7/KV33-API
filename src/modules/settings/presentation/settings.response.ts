import { ApiProperty } from '@nestjs/swagger';

export class AutomaticJobResponse {
  @ApiProperty() key: string;
  @ApiProperty() name: string;
  @ApiProperty() description: string;
  @ApiProperty() schedule: string;
  @ApiProperty() enabled: boolean;
  @ApiProperty() configurable: boolean;
  @ApiProperty({ type: String, nullable: true }) lastRunAt: string | null;
  @ApiProperty({ type: String, nullable: true }) lastResult: string | null;
  @ApiProperty({ type: String, nullable: true }) editPath: string | null;
}
