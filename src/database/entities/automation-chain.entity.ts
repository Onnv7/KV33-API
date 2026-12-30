import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AccountEntity } from './account.entity';

@Entity('automation_chain')
export class AutomationChainEntity {
  @PrimaryColumn({ type: 'varchar', length: 36 })
  id: string;

  @Column({ type: 'varchar', length: 60 })
  name: string;

  @Column({ type: 'double', default: 0 })
  x: number;

  @Column({ type: 'double', default: 0 })
  y: number;

  @Column({ type: 'double', default: 320 })
  width: number;

  @Column({ type: 'double', default: 160 })
  height: number;

  @Column({ default: false })
  collapsed: boolean;

  @ManyToOne(() => AccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'updated_by' })
  updatedBy: AccountEntity | null;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
