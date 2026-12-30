import type {
  RandomColumn,
  RandomSchedule,
  RandomSettingsInput,
} from '../domain/figures-random';

export type StoredRandomSettings = RandomSchedule & {
  updatedBy: string | null;
};

export interface FiguresRandomStore {
  settings(): Promise<StoredRandomSettings | null>;
  columns(): Promise<RandomColumn[]>;
  officerIds(): Promise<string[]>;
  save(input: RandomSettingsInput, actorId: string): Promise<void>;
  markRun(day: string): Promise<void>;
}
