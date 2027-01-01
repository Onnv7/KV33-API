import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '../../../shared/domain/enums';
import type {
  OfficerCounts,
  OverviewSchedule,
  OverviewView,
  TrendPoint,
} from '../domain/overview';

class OverviewBatchResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;
}

class OverviewCountsResponse implements OfficerCounts {
  @ApiProperty()
  managed: number;

  @ApiProperty()
  dueToday: number;

  @ApiProperty()
  overdue: number;

  @ApiProperty()
  upcoming7: number;
}

class OverviewProgressResponse {
  @ApiProperty()
  reported: number;

  @ApiProperty()
  pending: number;

  @ApiProperty()
  overdue: number;
}

class OverviewScheduleResponse implements OverviewSchedule {
  @ApiProperty()
  id: string;

  @ApiProperty()
  accountId: string;

  @ApiProperty()
  officerName: string;

  @ApiProperty()
  facilityName: string;

  @ApiProperty({ type: String, nullable: true })
  address: string | null;

  @ApiProperty({ format: 'date' })
  inspectionDay: string;

  @ApiProperty()
  reported: boolean;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  reportedDay: string | null;

  @ApiProperty()
  postponed: boolean;
}

class OverviewDailyReportResponse {
  @ApiProperty()
  reported: number;

  @ApiProperty()
  due: number;

  @ApiProperty()
  figures: boolean;

  @ApiProperty()
  outreach: number;

  @ApiProperty()
  penalties: number;
}

class OverviewTrendResponse implements TrendPoint {
  @ApiProperty({ format: 'date' })
  day: string;

  @ApiProperty()
  reported: number;

  @ApiProperty()
  penalties: number;
}

class OverviewOfficerResponse {
  @ApiProperty({ type: OverviewCountsResponse })
  counts: OfficerCounts;

  @ApiProperty({ type: OverviewProgressResponse })
  progress: OverviewView['officer']['progress'];

  @ApiProperty({ type: [OverviewScheduleResponse], maxItems: 50 })
  schedules: OverviewSchedule[];

  @ApiProperty({ type: OverviewDailyReportResponse })
  dailyReport: OverviewView['officer']['dailyReport'];

  @ApiProperty({ type: [OverviewTrendResponse], minItems: 30, maxItems: 30 })
  trend: TrendPoint[];
}

class OverviewTeamOfficerResponse {
  @ApiProperty()
  accountId: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  managed: number;

  @ApiProperty()
  dueToday: number;

  @ApiProperty()
  reportedToday: number;

  @ApiProperty()
  overdue: number;

  @ApiProperty()
  figuresToday: boolean;
}

class OverviewMonthResponse {
  @ApiProperty()
  inspected: number;

  @ApiProperty()
  penalties: number;

  @ApiProperty()
  outreach: number;
}

class OverviewTeamResponse {
  @ApiProperty({ type: [OverviewTeamOfficerResponse] })
  officers: OverviewView['team']['officers'];

  @ApiProperty({ type: OverviewMonthResponse })
  month: OverviewView['team']['month'];

  @ApiProperty({ type: [OverviewTrendResponse], minItems: 30, maxItems: 30 })
  trend: TrendPoint[];
}

class OverviewAutomationResponse {
  @ApiProperty()
  type: string;

  @ApiProperty()
  status: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  at: string | null;
}

class OverviewAdminResponse {
  @ApiProperty({ type: [OverviewAutomationResponse] })
  automation: OverviewView['admin']['automation'];

  @ApiProperty({ type: 'object', additionalProperties: true, nullable: true })
  storage: unknown;
}

export class OverviewResponse implements OverviewView {
  @ApiProperty({ format: 'date' })
  today: string;

  @ApiProperty({ type: OverviewBatchResponse, nullable: true })
  batch: OverviewView['batch'];

  @ApiProperty({ type: 'object', additionalProperties: true })
  reportWindow: unknown;

  @ApiPropertyOptional({ type: OverviewOfficerResponse })
  officer?: OverviewView['officer'];

  @ApiPropertyOptional({ type: OverviewTeamResponse })
  team?: OverviewView['team'];

  @ApiPropertyOptional({ type: OverviewAdminResponse })
  admin?: OverviewView['admin'];
}

export const overviewSwagger = {
  summary: 'Get today overview for the current role',
  dataType: OverviewResponse,
  roles: [Role.ADMIN, Role.LEADER, Role.DEPUTY, Role.INSPECTION_OFFICER],
};

class OfficerPeriodResponse {
  @ApiProperty()
  day: number;

  @ApiProperty()
  week: number;

  @ApiProperty()
  month: number;

  @ApiProperty({ description: 'Custom from/to range, or the day itself' })
  range: number;
}

class OfficerManagedResponse {
  @ApiProperty()
  active: number;

  @ApiProperty()
  new: number;

  @ApiProperty()
  ended: number;
}

class OfficerStatsRowResponse {
  @ApiProperty()
  accountId: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: OfficerManagedResponse })
  managed: OfficerManagedResponse;

  @ApiProperty({ type: OfficerPeriodResponse })
  registered: OfficerPeriodResponse;

  @ApiProperty({ type: OfficerPeriodResponse })
  penalties: OfficerPeriodResponse;
}

class OfficerStatsResponse {
  @ApiProperty({ format: 'date' })
  day: string;

  @ApiProperty({
    type: OverviewBatchResponse,
    nullable: true,
    description: 'Open batch the managed counts come from',
  })
  batch: OverviewBatchResponse | null;

  @ApiProperty({
    description:
      'Inclusive from/to days of the day, week (Monday to Sunday), month and custom range periods',
  })
  periods: Record<string, { from: string; to: string }>;

  @ApiProperty({ type: [OfficerStatsRowResponse] })
  officers: OfficerStatsRowResponse[];
}

export const officerStatsSwagger = {
  summary:
    'Get managed facilities, registered inspections and penalties per officer for the day, week and month of a day',
  dataType: OfficerStatsResponse,
  roles: [Role.ADMIN, Role.LEADER, Role.DEPUTY, Role.INSPECTION_OFFICER],
};
