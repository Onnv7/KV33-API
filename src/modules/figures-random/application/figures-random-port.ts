import type {
  RandomColumn,
  RandomSettingsInput,
} from '../domain/figures-random';

export type StoredRandomSettings = {
  updatedBy: string | null;
};

export interface FiguresRandomStore {
  settings(): Promise<StoredRandomSettings | null>;
  columns(): Promise<RandomColumn[]>;
  officerIds(): Promise<string[]>;
  save(input: RandomSettingsInput, actorId: string): Promise<void>;
}
