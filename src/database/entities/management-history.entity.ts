import {
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  Column,
  JoinColumn,
  Unique,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { FacilityEntity } from './facility.entity';
import { BatchEntity } from './batch.entity';
import { FacilityRecordStatus as FacilityRecordStatus } from '../../shared/domain/enums';
import { AccountEntity } from './account.entity';

@Entity('management_history')
@Unique('UQ_history', ['facility', 'batch', 'account'])
export class ManagementHistoryEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    name: 'facility_record_status',
    enum: FacilityRecordStatus,
    type: 'enum',
  })
  facilityRecordStatus: FacilityRecordStatus;

  @ManyToOne(() => FacilityEntity, (facility) => facility.managementHistoryList)
  @JoinColumn({ name: 'facility_id' })
  facility: FacilityEntity;

  @ManyToOne(() => AccountEntity, (account) => account.managementHistoryList)
  @JoinColumn({ name: 'account_id' })
  account: AccountEntity;

  @ManyToOne(() => BatchEntity, (batch) => batch.managementHistoryList)
  @JoinColumn({ name: 'batch_id' })
  batch: BatchEntity;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
