import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import {
  OwnerType,
  FireSafetyApprovalStatus,
  FacilityStatus,
} from '../common/constant/enum.constant';
import { AccountEntity } from './account.entity';
import { FacilityClassificationEntity } from './facility-classification.entity';
import { FacilityScaleEntity } from './facility-scale.entity';
import { IndustryEntity } from './industry.entity';
import { ManagementHistoryEntity } from './management-history.entity';

@Entity({ name: 'facility' })
export class FacilityEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'name' })
  name: string;

  @Column({ name: 'owner_type', enum: OwnerType, type: 'enum' })
  ownerType: OwnerType;

  @Column({ name: 'pc07_record_code', unique: true, nullable: true })
  pc07RecordCode: string;

  @Column({ name: 'command_center_code', unique: true, nullable: true })
  commandCenterCode: string;

  @Column({ name: 'street_name' })
  streetName: string;

  @Column({ name: 'neighborhood' })
  neighborhood: string;

  @Column({ name: 'ward' })
  ward: string;

  @Column({ name: 'established_year', nullable: true })
  establishedYear: number;

  @Column({
    name: 'fire_safety_approval_status',
    enum: FireSafetyApprovalStatus,
    type: 'enum',
    nullable: true,
  })
  fireSafetyApprovalStatus: FireSafetyApprovalStatus;

  @Column({ name: 'subject_to_insurance', type: 'boolean', default: false })
  subjectToInsurance: boolean;

  @OneToOne(
    () => FacilityScaleEntity,
    (facilityScale) => facilityScale.facility,
    { cascade: true },
  )
  @JoinColumn({ name: 'facility_scale_id' })
  facilityScale: FacilityScaleEntity;

  @ManyToOne(() => IndustryEntity, (industry) => industry.facilities, {
    cascade: true,
  })
  @JoinColumn({ name: 'industry_id' })
  industry: IndustryEntity;

  @Column({ name: 'is_deleted', type: 'boolean', default: false })
  isDeleted: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => AccountEntity, (account) => account.facilities, {
    cascade: true,
  })
  @JoinColumn({ name: 'edited_by' })
  editedBy: AccountEntity;

  @ManyToMany(
    () => FacilityClassificationEntity,
    (facilityClassification) => facilityClassification.facilities,
  )
  @JoinTable({
    name: 'facility_appendix',
    joinColumn: { name: 'facility_id', referencedColumnName: 'id' },
    inverseJoinColumn: {
      name: 'facility_classification_id',
      referencedColumnName: 'id',
    },
  })
  facilityClassifications: FacilityClassificationEntity[];

  @OneToMany(
    () => ManagementHistoryEntity,
    (facilityBatch) => facilityBatch.facility,
    {
      cascade: ['insert', 'update'],
    },
  )
  managementHistories: ManagementHistoryEntity[];

  @Column({
    name: 'facility_status',
    type: 'enum',
    enum: FacilityStatus,
    default: FacilityStatus.ACTIVE,
  })
  facilityStatus: FacilityStatus;
}
