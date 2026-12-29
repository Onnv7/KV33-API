import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ManagementHistoryEntity } from './management-history.entity';
import { BatchStatus } from '../../shared/domain/enums';

import { AccountEntity } from './account.entity';
@Entity('batch')
export class BatchEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'name', unique: true })
  name: string;

  @Column({ name: 'number', type: 'int', unique: true, nullable: true })
  number: number | null;

  @Column({ name: 'note', type: 'varchar', length: 500, nullable: true })
  note: string | null;

  @Column({ name: 'status', enum: BatchStatus, type: 'enum' })
  status: BatchStatus;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => AccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'edited_by' })
  editedBy?: AccountEntity | null;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToMany(
    () => ManagementHistoryEntity,
    (facilityBatch) => facilityBatch.batch,
    {
      cascade: ['insert', 'update'],
    },
  )
  managementHistoryList: ManagementHistoryEntity[];
}
