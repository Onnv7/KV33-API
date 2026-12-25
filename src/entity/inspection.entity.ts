import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { FacilityEntity } from './facility.entity';
import {
  FacilityStatus,
  InspectionType,
} from '../common/constant/enum.constant';
import { AccountEntity } from './account.entity';
import { InspectionRescheduleEntity } from './inspection-reschedule.entity';
import { PenaltyEntity } from './penalty.entity';

@Entity('inspection')
export class InspectionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => FacilityEntity, (facility) => facility.inspectionList)
  @JoinColumn({ name: 'facility_id' })
  facility: FacilityEntity;

  @Column({ name: 'has_insurance', nullable: true })
  hasInsurance?: boolean;

  @Column({ name: 'type', enum: InspectionType, type: 'enum' })
  type?: InspectionType;

  @Column({
    name: 'facility_status',
    type: 'enum',
    enum: FacilityStatus,
    default: FacilityStatus.ACTIVE,
  })
  facilityStatus?: FacilityStatus;

  @Column({ name: 'guideline_count', nullable: true })
  guidelineCount?: number;

  @Column({ name: 'note', type: 'text', nullable: true })
  note?: string;

  @Column({ name: 'registration_note', type: 'text', nullable: true })
  registrationNote?: string;

  @ManyToOne(() => AccountEntity, (account) => account.inspectionList)
  @JoinColumn({ name: 'account_id' })
  account: AccountEntity;

  @OneToOne(() => PenaltyEntity)
  @JoinColumn({ name: 'penalty_id' })
  penalty: PenaltyEntity;

  // The day of the visit; a late report has a later reportedAt.
  @Column({ name: 'inspected_on', type: 'date', nullable: true })
  inspectedOn?: string;

  @Column({ name: 'reportedAt', type: 'datetime', nullable: true })
  reportedAt?: Date;

  @Column({ name: 'postponed_at', type: 'datetime', nullable: true })
  postponedAt?: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => AccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'edited_by' })
  editedBy?: AccountEntity | null;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  //======================
  @OneToMany(
    () => InspectionRescheduleEntity,
    (inspectionReschedule) => inspectionReschedule.inspection,
    { cascade: ['insert'] },
  )
  inspectionRescheduleList: InspectionRescheduleEntity[];
}
