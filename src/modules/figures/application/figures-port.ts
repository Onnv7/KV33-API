import type { LastUpdate } from '../../../shared/domain/last-update';
import type {
  CustomValueChanges,
  CustomValues,
} from '../../table-column/domain/table-column';
import type { FiguresFailure, FiguresOfficer } from '../domain/figures-rules';
import type {
  FiguresColumn,
  FiguresSummaryRow,
} from '../domain/figures-summary';

export class FiguresError extends Error {
  constructor(readonly reason: FiguresFailure) {
    super(reason);
  }
}

export type FiguresRange = { from: string; to: string };
export type FiguresDraft = {
  id: string;
  officerId: string | null;
  customValues: CustomValues | null;
  generatedKeys: string[] | null;
};
export type StoredFigures = FiguresDraft & {
  officerName: string | null;
  officer: FiguresOfficer | null;
  lastUpdate: LastUpdate;
};
export type FiguresDay = {
  rows: StoredFigures[];
  officers: { id: string; name: string }[];
};

export interface FiguresTransaction {
  rows: FiguresDraft[];
  officer(id: string): Promise<(FiguresOfficer & { id: string }) | null>;
  customValues(
    previous: FiguresDraft | undefined,
    changes: CustomValueChanges,
  ): Promise<CustomValues | null>;
  save(
    previous: FiguresDraft | undefined,
    officerId: string,
    customValues: CustomValues,
    actorId: string | null,
    generatedKeys: string[],
  ): Promise<void>;
  remove(id: string): Promise<void>;
  read(): Promise<FiguresDay>;
}

export interface FiguresStore {
  day(day: string): Promise<FiguresDay>;
  summary(range: FiguresRange): Promise<{
    columns: FiguresColumn[];
    rows: FiguresSummaryRow[];
    generatedCells: number;
  }>;
  change<T>(
    day: string,
    operation: (transaction: FiguresTransaction) => Promise<T>,
  ): Promise<T>;
}
