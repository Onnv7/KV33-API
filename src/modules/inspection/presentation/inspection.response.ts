import { ApiProperty } from '@nestjs/swagger';
import { InspectionStatus } from '../../../shared/domain/enums';

import type { LastUpdate } from '../../../shared/domain/last-update';
import type { InspectionResult } from '../domain/inspection-schedule';
class FacilityInspectionSchedule {
  @ApiProperty({ type: String, nullable: true }) pc07RecordCode: string | null;
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: String, nullable: true })
  streetName: string | null;

  @ApiProperty({ type: String, nullable: true })
  neighborhood: string | null;

  @ApiProperty({ type: String, nullable: true })
  ward: string | null;
}

export class InspectionRegistrationBatch {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;
}

class InspectionTypeResponse {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
}

class InspectionScheduleItem {
  @ApiProperty({ type: Object, nullable: true }) facilityValues: Record<
    string,
    unknown
  > | null;
  @ApiProperty({ type: Object, nullable: true }) scheduleValues: Record<
    string,
    unknown
  > | null;
  @ApiProperty({ required: false }) lastUpdate?: LastUpdate;
  @ApiProperty({ nullable: true }) result: InspectionResult | null;
  @ApiProperty()
  accountId: string;
  @ApiProperty()
  officerName: string;
  @ApiProperty()
  postponed: boolean;
  @ApiProperty()
  late: boolean;
  @ApiProperty()
  canEdit: boolean;
  @ApiProperty()
  canDelete: boolean;
  @ApiProperty()
  id: string;

  @ApiProperty({ type: () => FacilityInspectionSchedule, required: true })
  facility: FacilityInspectionSchedule;

  @ApiProperty()
  inspectionDate?: Date;

  @ApiProperty({ type: String, nullable: true, example: '2026-12-24' })
  inspectionDay: string | null;

  @ApiProperty({ type: InspectionTypeResponse })
  type: InspectionTypeResponse;

  @ApiProperty({ type: String, nullable: true })
  registrationNote: string | null;

  @ApiProperty()
  inspectionStatus?: InspectionStatus;
}

export class GetInspectionScheduleList {
  @ApiProperty()
  totalItems: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty({ type: [InspectionScheduleItem] })
  facilityList: InspectionScheduleItem[];
}
