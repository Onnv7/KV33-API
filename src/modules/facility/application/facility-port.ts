import type {
  BatchStatus,
  FacilityRecordStatus,
} from '../../../shared/domain/enums';

import type {
  CustomValueChanges,
  CustomValues,
} from '../../table-column/domain/table-column';
import type { FacilitySort } from '../domain/facility-sort';

export type FacilityInput = {
  name: string;
  pc07RecordCode?: string | null;
  commandCenter?: {
    code?: string | null;
  } | null;
  streetName?: string | null;
  neighborhood?: string | null;
  ward?: string | null;
  industryId?: string | null;
};

export type FacilityUpdate = FacilityInput & {
  facilityRecordStatus: FacilityRecordStatus;
};

export type FacilityQuery = FacilitySort & {
  batchId: string;
  page: number;
  pageSize: number;
  key?: string;
  filters: {
    status?: FacilityRecordStatus[];
    industry?: string[];
    ward?: string[];
    officer?: string[];
    columns?: string[];
  };
};

type Account = {
  id: string;
  profile?: { firstName: string; lastName: string };
};
type Batch = { id: string; status: BatchStatus; createdAt: Date };
type Industry = {
  id: string;
  name: string;
  field?: { id: string; name: string };
};

export type CustomValuesInput = { customValues?: CustomValueChanges };

export type FacilityChanges = Partial<FacilityInput> & CustomValuesInput;

export type FacilityBatchUpdateItem = {
  facilityId: string;
  changes: FacilityChanges;
};

export type NewFacility = Omit<
  FacilityInput,
  'commandCenter' | 'industryId'
> & {
  industry: Industry | null;
  customValues?: CustomValueChanges | null;
  commandCenter: { code: string | null; id?: string };
  managementHistoryList: {
    facilityRecordStatus: FacilityRecordStatus;
    account: Account | null;
    batch: Batch;
  }[];
};

export type Facility = NewFacility & {
  id: string;
  editedBy?: Account | null;
  updatedAt: Date;
  customValues?: CustomValues | null;
  inspectionList?: { id: string }[];
  canDelete?: boolean;
};

export type FacilityForDeletion = {
  id: string;
  managementHistoryList: { id: string; account?: { id: string } | null }[];
};

export type FacilityUsage = {
  id: string;
  histories: number;
  inspections: number;
};

export interface FacilityStore {
  findAccount(id: string): Promise<Account | null>;
  findActiveOfficer(id: string): Promise<Account | null>;
  findOpenBatch(id: string): Promise<Batch | null>;
  findIndustry(id: string, withField: boolean): Promise<Industry | null>;
  create(data: NewFacility): NewFacility;
  saveCreated(
    data: NewFacility,
    customValues?: CustomValueChanges,
  ): Promise<Facility>;
  saveList(
    data: NewFacility[],
    customValues?: (CustomValueChanges | undefined)[],
  ): Promise<void>;
  get(id: string, batchId: string): Promise<Facility | null>;
  findForUpdate(id: string, batchId: string): Promise<Facility | null>;
  save(facility: Facility, customValues?: CustomValueChanges): Promise<void>;
  findForDeletion(id: string): Promise<FacilityForDeletion | null>;
  findForDeletionInOpenBatch(id: string): Promise<FacilityForDeletion>;
  findUsage(ids: string[]): Promise<FacilityUsage[]>;
  softDelete(facilities: FacilityForDeletion[]): Promise<void>;
  list(query: FacilityQuery, accountId?: string): Promise<[Facility[], number]>;
  readExcel(buffer: Buffer): Promise<NewFacility[]>;
}

export { FacilityError, type FacilityFailure } from '../domain/facility-error';
