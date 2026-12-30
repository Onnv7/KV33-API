import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AccountEntity } from './account.entity';

@Entity('report_window')
export class ReportWindowEntity {
  @PrimaryColumn({ type: 'int' })
  id: number;

  @Column({ name: 'open_time', length: 5 })
  openTime: string;

  @Column({ name: 'lock_time', length: 5 })
  lockTime: string;

  @Column({ name: 'manual_open', type: 'boolean', nullable: true })
  manualOpen: boolean | null;

  @Column({
    name: 'manual_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  manualAt: Date | null;

  @Column({ length: 16, default: 'automation' })
  source: 'automation' | 'manual';

  @Column({
    name: 'next_change_at',
    type: 'datetime',
    precision: 3,
    nullable: true,
  })
  nextChangeAt: Date | null;

  @ManyToOne(() => AccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'edited_by' })
  editedBy: AccountEntity | null;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
