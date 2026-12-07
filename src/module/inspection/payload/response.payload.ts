import { ApiProperty } from '@nestjs/swagger';
import {
  FacilityStatus,
  InspectionScheduleStatus,
} from '../../../common/constant/enum.constant';
import { IndustryEntity } from '../../../entity/industry.entity';
import { InspectionEntity } from '../../../entity/inspection.entity';
import { InspectionRescheduleEntity } from '../../../entity/inspection-reschedule.entity';

class FacilityInspectionSchedule {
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

export class InspectionScheduleItem {
  @ApiProperty()
  id: string;

  @ApiProperty({ type: () => FacilityInspectionSchedule, required: true })
  facility: FacilityInspectionSchedule;

  @ApiProperty()
  inspectionDate: Date;

  @ApiProperty()
  inspectionStatus: InspectionScheduleStatus;

  static fromInspectionEntityList(inspectionEntityList: InspectionEntity[]) {
    const data = inspectionEntityList.map((inspection) => {
      const facility = inspection.facility;
      const schedule = inspection.inspectionRescheduleList ?? [];

      const latestReschedule = schedule.reduce<
        InspectionRescheduleEntity | undefined
      >(
        (latest, current) =>
          !latest || new Date(current.date) > new Date(latest.date)
            ? current
            : latest,
        undefined,
      );

      const inspectionDate = latestReschedule?.date;
      let inspectionStatus: InspectionScheduleStatus | undefined;

      if (schedule.length >= 2) {
        inspectionStatus = InspectionScheduleStatus.RESCHEDULED;
      } else if (inspectionDate) {
        const date = new Date(inspectionDate);
        const today = new Date();

        date.setHours(0, 0, 0, 0);
        today.setHours(0, 0, 0, 0);

        if (date.getTime() > today.getTime()) {
          inspectionStatus = InspectionScheduleStatus.UPCOMING;
        } else if (date.getTime() === today.getTime()) {
          inspectionStatus = InspectionScheduleStatus.DUE_TODAY;
        } else {
          inspectionStatus = InspectionScheduleStatus.OVERDUE;
        }
      }

      return {
        id: inspection.id,
        facility: {
          id: facility.id,
          name: facility.name,
          streetName: facility.streetName,
          neighborhood: facility.neighborhood,
          ward: facility.ward,
        },
        inspectionDate,
        inspectionStatus,
      };
    });
    return data;
  }
}

export class GetInspectionScheduleList {
  @ApiProperty()
  totalItems: number;

  @ApiProperty()
  totalPages: number;

  @ApiProperty({ type: [InspectionScheduleItem] })
  facilityList: InspectionScheduleItem[];
}

export class CreateInspectionReportRequest {
  @ApiProperty()
  hasInsurance?: boolean;

  @ApiProperty()
  guidelineCount?: number;

  @ApiProperty()
  facilityStatus?: FacilityStatus;

  @ApiProperty()
  note?: string;
}
