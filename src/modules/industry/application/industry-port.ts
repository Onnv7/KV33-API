export type IndustryFailure =
  'missing' | 'invalid' | 'not-found' | 'duplicate' | 'in-use';

export type ManagedField = Category & { isActive: boolean; inUse: boolean };
export type ManagedIndustry = ManagedField & {
  fieldId: string;
  fieldName: string;
};

export type FieldDraft = { code: string; name: string };
export type FieldChange = { name?: string; isActive?: boolean };
export type IndustryDraft = FieldDraft & { fieldId: string };
export type IndustryChange = FieldChange & { fieldId?: string };

export interface IndustryAdminStore {
  managedFields(): Promise<ManagedField[]>;
  managedIndustries(): Promise<ManagedIndustry[]>;
  addField(draft: FieldDraft): Promise<void>;
  updateField(id: string, change: FieldChange): Promise<void>;
  removeField(id: string): Promise<void>;
  addIndustry(draft: IndustryDraft): Promise<void>;
  updateIndustry(id: string, change: IndustryChange): Promise<void>;
  removeIndustry(id: string): Promise<void>;
}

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

export interface IndustryStore extends IndustryAdminStore {
  fields(): Promise<Field[]>;
  field(filter: { id: string } | { code: string }): Promise<Field | null>;
  statistics(batchId: string, accountId?: string): Promise<IndustryStatistics>;
  save(field: Field, update: IndustryUpdate): Promise<void>;
}
