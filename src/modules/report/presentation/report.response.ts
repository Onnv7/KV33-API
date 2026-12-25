import { ApiProperty } from '@nestjs/swagger';

export class ReportWindowResponse {
  @ApiProperty() openTime: string;
  @ApiProperty() lockTime: string;
  @ApiProperty() isOpen: boolean;
  @ApiProperty() manual: boolean;
  @ApiProperty() nextChangeAt: string;
}
