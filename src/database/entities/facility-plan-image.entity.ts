import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { PlanMime } from '../../modules/facility/domain/facility-plan';
import { AccountEntity } from './account.entity';
import { FacilityEntity } from './facility.entity';

@Entity({ name: 'facility_plan_image' })
@Index(['facilityId', 'position'])
export class FacilityPlanImageEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'facility_id', type: 'varchar', length: 36 })
  facilityId: string;

  @ManyToOne(() => FacilityEntity, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'facility_id' })
  facility: FacilityEntity;

  @Column({ type: 'varchar', length: 100, nullable: true })
  caption: string | null;

  @Column({ type: 'int', unsigned: true })
  position: number;

  @Column({ type: 'int', unsigned: true })
  size: number;

  @Column({ name: 'thumb_size', type: 'int', unsigned: true })
  thumbSize: number;

  @Column({ type: 'varchar', length: 16 })
  mime: PlanMime;

  @Column({
    name: 'uploaded_by_id',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  uploadedById: string | null;

  @ManyToOne(() => AccountEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'uploaded_by_id' })
  uploadedBy: AccountEntity | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
