import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AccountEntity } from './account.entity';

@Entity('figures_reminder')
export class FiguresReminderEntity {
  @PrimaryColumn({ type: 'int' })
  id: number;

  @Column({ type: 'boolean', default: false })
  enabled: boolean;

  @Column({ type: 'json', nullable: true })
  times: string[] | null;

  @Column({ name: 'skip_weekends', type: 'boolean', default: true })
  skipWeekends: boolean;

  @Column({ name: 'admin_summary', type: 'boolean', default: false })
  adminSummary: boolean;

  @Column({
    name: 'last_run_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  lastRunAt: Date | null;

  @Column({
    name: 'last_result',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  lastResult: string | null;

  @ManyToOne(() => AccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'edited_by' })
  editedBy: AccountEntity | null;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
