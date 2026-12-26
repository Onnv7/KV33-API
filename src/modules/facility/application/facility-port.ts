import type {
  BatchStatus,
  FacilityAppendix,
  FacilityRecordStatus,
  FacilityStatus,
  FireSafetyApprovalStatus,
  OwnerType,
} from '../../../shared/domain/enums';

import type {
  CustomValueChanges,
  CustomValues,
} from '../../table-column/domain/table-column';

export type FacilityInput = {
  name: string;
  facilityStatus: FacilityStatus;
  ownerType: OwnerType;
  pc07RecordCode: string;
  commandCenter: {
    code: string;
    isDbDeclared: boolean;
    isTransmissionCommitted: boolean;
    hasInstalledTransmission: boolean;
  };
  streetName: string;
  neighborhood: string;
  ward: string;
  establishedYear: number;
  fireSafetyApprovalStatus: FireSafetyApprovalStatus;
  facilityAppendixList: FacilityAppendix[];
  industryId: string;
  numberOfFloors: number;
  totalArea: number;
  volume: number;
};

export type FacilityUpdate = FacilityInput & {
  facilityRecordStatus: FacilityRecordStatus;
};

export type FacilityQuery = {
  batchId: string;
  page: number;
  pageSize: number;
  key?: string;
  filters: {
    status?: FacilityRecordStatus[];
    ownerType?: OwnerType[];
    industry?: string[];
    facilityAppendixList?: FacilityAppendix[];
    fireSafetyApprovalStatus?: FireSafetyApprovalStatus[];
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
type Appendix = { id: string; name: FacilityAppendix };

export type CustomValuesInput = { customValues?: CustomValueChanges };

export type NewFacility = Omit<
  FacilityInput,
  | 'commandCenter'
  | 'fireSafetyApprovalStatus'
  | 'facilityAppendixList'
  | 'industryId'
  | 'numberOfFloors'
  | 'totalArea'
  | 'volume'
> & {
  industry: Industry;
  fireSafetyApprovalStatus: FireSafetyApprovalStatus | null;
  commandCenter: FacilityInput['commandCenter'] & { id?: string };
  facilityAppendixList: Appendix[];
  facilityScale: Pick<
    FacilityInput,
    'numberOfFloors' | 'totalArea' | 'volume'
  > & { id?: string };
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
  findByNames(names: FacilityAppendix[]): Promise<(Appendix | null)[]>;
  findMatchingAppendices(names: FacilityAppendix[]): Promise<Appendix[]>;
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

export type FacilityFailure =
  | 'industry-not-found'
  | 'batch-not-found'
  | 'invalid-data'
  | 'record-status-flow'
  | 'record-carried-over'
  | 'batch-closed'
  | 'appendix-not-found'
  | 'facility-not-found'
  | 'officer-not-found'
  | 'forbidden'
  | 'cannot-delete';

export class FacilityError extends Error {
  constructor(readonly reason: FacilityFailure) {
    super(reason);
  }
}
