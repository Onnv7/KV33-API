import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ManagementHistoryEntity } from './management-history.entity';
import { BatchStatus } from '../common/constant/enum.constant';

@Entity('batch')
export class BatchEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'name', unique: true })
  name: string;

  @Column({ name: 'status', enum: BatchStatus, type: 'enum' })
  status: BatchStatus;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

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
