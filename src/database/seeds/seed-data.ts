import { readFileSync } from 'node:fs';
import type { Role, FacilityAppendix } from '../../shared/domain/enums';
import type { FacilityEntity } from '../entities/facility.entity';
import type { FacilityScaleEntity } from '../entities/facility-scale.entity';
export interface SeedAccount {
  username: string;
  password: string;
  roles: Role[];
  firstName: string;
  lastName: string;
}
export type SeedFacility = Omit<FacilityEntity, 'facilityAppendixList'> &
  FacilityScaleEntity & { facilityAppendixList: FacilityAppendix[] };
export interface SeedField {
  field: string;
  code: string;
  industries: { name: string; code: string }[];
}
export function readSeed<T>(path: string): T[] {
  return JSON.parse(readFileSync(path, 'utf-8')) as T[];
}
