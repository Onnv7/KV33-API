import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { CustomValues } from '../../modules/table-column/domain/table-column';
import { AccountEntity } from './account.entity';

@Entity('daily_figures')
@Index(['day', 'officerId'], { unique: true })
export class DailyFiguresEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'date' })
  day: string;

  @Column({ name: 'officer_id', type: 'varchar', length: 36, nullable: true })
  officerId: string | null;

  @ManyToOne(() => AccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'officer_id' })
  officer: AccountEntity | null;

  @Column({ name: 'custom_values', type: 'json', nullable: true })
  customValues: CustomValues | null;

  @Column({ name: 'generated_keys', type: 'json', nullable: true })
  generatedKeys: string[] | null;

  @ManyToOne(() => AccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by' })
  createdBy: AccountEntity | null;

  @ManyToOne(() => AccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'edited_by' })
  editedBy: AccountEntity | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}
