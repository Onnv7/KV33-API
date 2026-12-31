import { readFileSync } from 'node:fs';
import type {
  Role,
  FacilityAppendix,
  OwnerType,
  FireSafetyApprovalStatus,
  FacilityStatus,
} from '../../shared/domain/enums';
import type { FacilityInput } from '../../modules/facility/application/facility-port';
import type {
  CustomValues,
  CustomValue,
  TableColumn,
} from '../../modules/table-column/domain/table-column';
export interface SeedAccount {
  username: string;
  password: string;
  role: Role;
  firstName: string;
  lastName: string;
  rank?: string;
  phoneNumber?: string;
}
export type SeedFacility = Omit<
  FacilityInput,
  'industryId' | 'commandCenter'
> & {
  facilityStatus: FacilityStatus;
  facilityAppendixList: FacilityAppendix[];
  ownerType: OwnerType;
  fireSafetyApprovalStatus: FireSafetyApprovalStatus;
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
  columns: {
    id: string;
    label: string;
    role?: TableColumn['role'];
    options?: TableColumn['options'];
  }[],
): CustomValues {
  const values = new Map<string, CustomValue>([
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
    columns.flatMap(({ id, label, role, options }) => {
      const value =
        role === 'facilityStatus'
          ? facility.facilityStatus
          : role === 'ownerType'
            ? facility.ownerType
            : role === 'approval'
              ? facility.fireSafetyApprovalStatus
              : role === 'appendix2'
                ? facility.facilityAppendixList.find((value) =>
                    (options ?? []).some(
                      (option) => option.id === String(value),
                    ),
                  )
                : role === 'appendix'
                  ? (options ?? [])
                      .filter((option) =>
                        facility.facilityAppendixList.includes(
                          option.id as FacilityAppendix,
                        ),
                      )
                      .map(({ id }) => id)
                  : values.get(label);
      return value == null || value === false ? [] : [[id, value]];
    }),
  );
}
