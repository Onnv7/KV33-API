import type { LastUpdate } from '../../../shared/domain/last-update';
import type {
  ColumnFacetRows,
  FacetFilters,
} from '../../report/application/facets';
import type {
  PendingQuery,
  ReportPage,
} from '../../report/application/report-port';
import type { SumColumn } from '../../table-column/domain/sum-columns';
import type {
  ColumnRules,
  CustomValueChanges,
  CustomValues,
} from '../../table-column/domain/table-column';
import type {
  OutreachFailure,
  OutreachOfficer,
  OutreachState,
} from '../domain/outreach-rules';

export class OutreachError extends Error {
  constructor(readonly reason: OutreachFailure) {
    super(reason);
  }
}

export type OutreachFilters = { officerId?: string[] } & Pick<
  FacetFilters,
  'ward' | 'columns' | 'source'
>;
export type OutreachSummaryQuery = OutreachFilters & {
  from: string;
  to: string;
};
export type OutreachListQuery = OutreachFilters &
  Pick<PendingQuery, 'page' | 'pageSize'> &
  Partial<Pick<OutreachSummaryQuery, 'from' | 'to'>> & { search?: string };

export type OutreachFields = {
  day: string;
  officerId: string;
  facilityId: string | null;
  organisationName: string;
  ward: string | null;
};

export type OutreachDraft = OutreachState & {
  id: string;
  customValues: CustomValues | null;
};

export type StoredOutreach = OutreachDraft &
  Omit<OutreachFields, 'officerId' | 'day'> & {
    officerName: string | null;
    facilityValues:
      import('../../table-column/domain/table-column').CustomValues | null;
    createdAt: Date;
    updatedAt: Date;
    lastUpdate: LastUpdate;
  };

export type OutreachTotals = {
  rows: number;
  facilities: number;
  sums: Record<string, number>;
};

export type OutreachSummary = {
  totals: OutreachTotals;
  byOfficer: (OutreachTotals & {
    officerId: string | null;
    officerName: string | null;
  })[];
  byWard: (OutreachTotals & { ward: string | null })[];
  byDay: (OutreachTotals & { day: string })[];
  sumColumns: SumColumn[];
  columnFacets: ColumnFacetRows<OutreachTotals>[];
};

export interface OutreachTransaction {
  find(id: string): Promise<OutreachDraft | null>;
  officer(id: string): Promise<OutreachOfficer | null>;
  facilityName(id: string): Promise<string | null>;
  organisationRules(): Promise<ColumnRules>;
  save(
    previous: OutreachDraft | null,
    fields: OutreachFields,
    actorId: string,
    changes: CustomValueChanges,
  ): Promise<StoredOutreach>;
  remove(id: string): Promise<void>;
}

export interface OutreachStore {
  list(query: OutreachListQuery): Promise<ReportPage<StoredOutreach>>;
  summary(query: OutreachSummaryQuery): Promise<OutreachSummary>;
  officers(): Promise<{ id: string; fullName: string }[]>;
  change<T>(
    operation: (transaction: OutreachTransaction) => Promise<T>,
  ): Promise<T>;
}
