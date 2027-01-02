import type { CustomValues } from '../../table-column/domain/table-column';

export type FacilityReportSnapshot = {
  name: string;
  address: string;
  ward: string | null;
  pc07RecordCode: string | null;
  values: CustomValues;
};

export type LiveFacility = {
  id: string;
  name: string;
  address: string;
  ward: string | null;
  pc07RecordCode: string | null;
};

export type FacilityChange = {
  label: string;
  reported: string;
  current: string;
};

export type ReportedFacility = LiveFacility & { changes?: FacilityChange[] };
