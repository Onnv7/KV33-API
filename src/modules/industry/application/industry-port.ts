export type IndustryFailure = 'missing';

export class IndustryError extends Error {
  constructor(readonly reason: IndustryFailure) {
    super(reason);
  }
}

export interface IndustryUpdate {
  name: string;
  industryList: { name: string; code: string }[];
}

export interface Category {
  id: string;
  name: string;
  code: string;
}

export interface Field extends Category {
  industryList: Category[];
}

export interface FieldStatistic {
  id: string;
  name: string;
  quantity: number;
  counts: Record<string, number>;
  industryList: {
    id: string;
    name: string;
    quantity: number;
    counts: Record<string, number>;
  }[];
}

export type IndustryStatistics = {
  fields: FieldStatistic[];
  appendixColumn: {
    id: string;
    label: string;
    options: { id: string; label: string; hidden: boolean }[];
  } | null;
};

export interface IndustryStore {
  fields(): Promise<Field[]>;
  field(filter: { id: string } | { code: string }): Promise<Field | null>;
  statistics(batchId: string, accountId?: string): Promise<IndustryStatistics>;
  save(field: Field, update: IndustryUpdate): Promise<void>;
}
