import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AccountEntity } from './account.entity';
import type { CustomValue } from '../../modules/table-column/domain/table-column';

@Entity('penalty')
export class PenaltyEntity {
  @Column({ name: 'source_snapshot', type: 'json', nullable: true })
  sourceSnapshot: Record<string, CustomValue | null> | null;

  @Column({ name: 'custom_values', type: 'json', nullable: true })
  customValues: Record<string, CustomValue> | null;

  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'shortcoming_count', type: 'int', nullable: true })
  legacyShortcomingCount: number | null;

  @Column({ name: 'violation_count', type: 'int', nullable: true })
  legacyViolationCount: number | null;

  @Column({
    name: 'fine_millions',
    type: 'decimal',
    precision: 12,
    scale: 3,
    nullable: true,
  })
  legacyFineMillions: string | null;

  @Column({ name: 'violation_description', type: 'text', nullable: true })
  legacyViolationDescription: string | null;

  @Column({ name: 'reported_at', type: 'datetime' })
  reportedAt: Date;

  @ManyToOne(() => AccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'reported_by' })
  reportedBy: AccountEntity | null;

  @ManyToOne(() => AccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'edited_by' })
  editedBy: AccountEntity | null;

  @Column({ name: 'updated_at', type: 'datetime', nullable: true })
  updatedAt: Date | null;
}
