import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AccountEntity } from './account.entity';
import { BatchEntity } from './batch.entity';
import { FacilityEntity } from './facility.entity';

export const transferStatuses = [
  'PENDING',
  'ACCEPTED',
  'REJECTED',
  'CANCELLED',
] as const;
export type TransferStatus = (typeof transferStatuses)[number];

@Entity('facility_transfer')
@Index(['status', 'toAccountId'])
@Index(['status', 'fromAccountId'])
export class FacilityTransferEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'batch_id', type: 'varchar', length: 36 })
  batchId: string;

  @ManyToOne(() => BatchEntity, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'batch_id' })
  batch: BatchEntity;

  @Column({ name: 'from_account_id', type: 'varchar', length: 36 })
  fromAccountId: string;

  @ManyToOne(() => AccountEntity, { createForeignKeyConstraints: false })
  @JoinColumn({ name: 'from_account_id' })
  fromAccount: AccountEntity | null;

  @Column({ name: 'to_account_id', type: 'varchar', length: 36 })
  toAccountId: string;

  @ManyToOne(() => AccountEntity, { createForeignKeyConstraints: false })
  @JoinColumn({ name: 'to_account_id' })
  toAccount: AccountEntity | null;

  @Column({ name: 'created_by_id', type: 'varchar', length: 36 })
  createdById: string;

  @ManyToOne(() => AccountEntity, { createForeignKeyConstraints: false })
  @JoinColumn({ name: 'created_by_id' })
  createdBy: AccountEntity | null;

  @Column({ type: 'enum', enum: transferStatuses, default: 'PENDING' })
  status: TransferStatus;

  @Column({ type: 'varchar', length: 500, nullable: true })
  note: string | null;

  @Column({
    name: 'decided_by_id',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  decidedById: string | null;

  @ManyToOne(() => AccountEntity, { createForeignKeyConstraints: false })
  @JoinColumn({ name: 'decided_by_id' })
  decidedBy: AccountEntity | null;

  @Column({ name: 'decided_at', type: 'datetime', nullable: true })
  decidedAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @OneToMany(() => FacilityTransferItemEntity, (item) => item.transfer, {
    cascade: ['insert'],
  })
  items: FacilityTransferItemEntity[];
}

@Entity('facility_transfer_item')
@Index(['facilityId'])
export class FacilityTransferItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => FacilityTransferEntity, (transfer) => transfer.items, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  @JoinColumn({ name: 'transfer_id' })
  transfer: FacilityTransferEntity;

  @Column({ name: 'facility_id', type: 'varchar', length: 36 })
  facilityId: string;

  @ManyToOne(() => FacilityEntity, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'facility_id' })
  facility: FacilityEntity;

  @Column({ name: 'facility_name', type: 'varchar', length: 500 })
  facilityName: string;
}
