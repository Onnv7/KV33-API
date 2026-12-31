import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { FieldValues } from '../../modules/inspection-docs/domain/inspection-docs';

@Entity('inspection_docs_officer_values')
export class InspectionDocsOfficerValuesEntity {
  @PrimaryColumn({ name: 'account_id', type: 'varchar', length: 36 })
  accountId: string;

  @Column({ type: 'json' })
  values: Partial<FieldValues>;
}
