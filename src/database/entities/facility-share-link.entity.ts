import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AccountEntity } from './account.entity';
import { BatchEntity } from './batch.entity';
import { FacilityEntity } from './facility.entity';

@Entity('facility_share_link')
@Index(['facilityId', 'batchId', 'createdAt'])
export class FacilityShareLinkEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    type: 'varchar',
    length: 43,
    charset: 'ascii',
    collation: 'ascii_bin',
    unique: true,
  })
  token: string;

  @Column({ name: 'facility_id', type: 'varchar', length: 36 })
  facilityId: string;

  @ManyToOne(() => FacilityEntity, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'facility_id' })
  facility: FacilityEntity;

  @Column({ name: 'batch_id', type: 'varchar', length: 36 })
  batchId: string;

  @ManyToOne(() => BatchEntity, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'batch_id' })
  batch: BatchEntity;

  @Column({ name: 'created_by_id', type: 'varchar', length: 36 })
  createdById: string;

  @ManyToOne(() => AccountEntity, { createForeignKeyConstraints: false })
  @JoinColumn({ name: 'created_by_id' })
  createdBy: AccountEntity | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @Column({
    name: 'expires_at',
    type: 'datetime',
    nullable: true,
  })
  expiresAt: Date | null;

  @Column({
    name: 'revoked_at',
    type: 'datetime',
    nullable: true,
  })
  revokedAt: Date | null;

  @Column({ name: 'view_count', type: 'int', unsigned: true, default: 0 })
  viewCount: number;

  @Column({
    name: 'last_viewed_at',
    type: 'datetime',
    nullable: true,
  })
  lastViewedAt: Date | null;
}
