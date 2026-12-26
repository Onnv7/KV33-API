import { readFileSync } from 'node:fs';
import type { Role, FacilityAppendix } from '../../shared/domain/enums';
import type { FacilityInput } from '../../modules/facility/application/facility-port';
import type { CustomValues } from '../../modules/table-column/domain/table-column';
export interface SeedAccount {
  username: string;
  password: string;
  role: Role;
  firstName: string;
  lastName: string;
}
export type SeedFacility = Omit<
  FacilityInput,
  'industryId' | 'commandCenter'
> & {
  facilityAppendixList: FacilityAppendix[];
  establishedYear: number;
  numberOfFloors: number;
  totalArea: number;
  volume: number;
  commandCenter: {
    code: string;
    isDbDeclared: boolean;
    isTransmissionCommitted: boolean;
    hasInstalledTransmission: boolean;
  };
};
export interface SeedField {
  field: string;
  code: string;
  industries: { name: string; code: string }[];
}
export function readSeed<T>(path: string): T[] {
  return JSON.parse(readFileSync(path, 'utf-8')) as T[];
}

export function seedFacilityCustomValues(
  facility: SeedFacility,
  columns: { id: string; label: string }[],
): CustomValues {
  const values = new Map<string, number | boolean>([
    ['Năm thành lập', facility.establishedYear],
    ['Số tầng', facility.numberOfFloors],
    ['Tổng diện tích (m²)', facility.totalArea],
    ['Thể tích (m³)', facility.volume],
    [
      'Đã khai báo CSDL trung tâm chỉ huy?',
      facility.commandCenter.isDbDeclared,
    ],
    ['Đã cam kết truyền tin?', facility.commandCenter.isTransmissionCommitted],
    [
      'Đã lắp đặt thiết bị truyền tin?',
      facility.commandCenter.hasInstalledTransmission,
    ],
  ]);
  return Object.fromEntries(
    columns.flatMap(({ id, label }) => {
      const value = values.get(label);
      return value == null || value === false ? [] : [[id, value]];
    }),
  );
}
