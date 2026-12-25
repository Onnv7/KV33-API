import { ApiProperty } from '@nestjs/swagger';
import {
  InspectionStatus,
  InspectionType,
} from '../../../common/constant/enum.constant';

import type { LastUpdate } from '../../../common/model/last-update';
import type { InspectionResult } from '../domain/inspection-schedule';
class FacilityInspectionSchedule {
  @ApiProperty({ type: String, nullable: true }) pc07RecordCode: string | null;
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  streetName: string;

  @ApiProperty()
  neighborhood: string;

  @ApiProperty()
  ward: string;
}

export class InspectionRegistrationBatch {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;
}

export class InspectionScheduleItem {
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

  @ApiProperty({ enum: InspectionType })
  type?: InspectionType;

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
