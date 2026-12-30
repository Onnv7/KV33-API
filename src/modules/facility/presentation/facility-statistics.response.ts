import { ApiProperty } from '@nestjs/swagger';
import type { FacilityColumnStatistics } from '../domain/facility-statistics';

class FacilityOptionCountResponse {
  @ApiProperty() name: string;
  @ApiProperty() count: number;
}

class FacilityColumnStatisticsResponse implements FacilityColumnStatistics {
  @ApiProperty() id: string;
  @ApiProperty() label: string;
  @ApiProperty({ type: [FacilityOptionCountResponse] })
  rows: FacilityOptionCountResponse[];
}

export class GetFacilityStatisticsResponse {
  @ApiProperty()
  totalFacilities: {
    total: number;
    active: number;
    new: number;
    ended: number;
  };

  @ApiProperty({ type: [FacilityColumnStatisticsResponse] })
  columns: FacilityColumnStatisticsResponse[];
}

export class GetMyFacilityStatisticsResponse extends GetFacilityStatisticsResponse {}
