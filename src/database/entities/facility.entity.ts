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
} from '../../shared/domain/enums';
import { AccountEntity } from './account.entity';
import { AppendixEntity as FacilityAppendixEntity } from './appendix.entity';
import { FacilityScaleEntity } from './facility-scale.entity';
import { IndustryEntity } from './industry.entity';
import { ManagementHistoryEntity } from './management-history.entity';
import { CommandCenterEntity } from './command-center.entity';
import { InspectionEntity } from './inspection.entity';
import type { CustomValue } from '../../modules/table-column/domain/table-column';

@Entity({ name: 'facility' })
export class FacilityEntity {
  @Column({ name: 'custom_values', type: 'json', nullable: true })
  customValues: Record<string, CustomValue> | null;

  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'name' })
  name: string;

  @Column({
    name: 'owner_type',
    enum: OwnerType,
    type: 'enum',
    nullable: true,
    select: false,
  })
  legacyOwnerType?: OwnerType | null;

  @Column({
    name: 'pc07_record_code',
    type: 'varchar',
    unique: true,
    nullable: true,
  })
  pc07RecordCode: string | null;

  @Column({ name: 'street_name', type: 'varchar', nullable: true })
  streetName: string | null;

  @Column({ name: 'neighborhood', type: 'varchar', nullable: true })
  neighborhood: string | null;

  @Column({ name: 'ward', type: 'varchar', nullable: true })
  ward: string | null;

  @Column({
    name: 'established_year',
    type: 'int',
    nullable: true,
    select: false,
  })
  legacyEstablishedYear?: number | null;

  @Column({
    name: 'fire_safety_approval_status',
    enum: FireSafetyApprovalStatus,
    type: 'enum',
    nullable: true,
    select: false,
  })
  legacyFireSafetyApprovalStatus?: FireSafetyApprovalStatus | null;

  @OneToOne(
    () => FacilityScaleEntity,
    (facilityScale) => facilityScale.facility,
    { nullable: true },
  )
  @JoinColumn({ name: 'facility_scale_id' })
  legacyFacilityScale?: FacilityScaleEntity | null;

  @OneToOne(
    () => CommandCenterEntity,
    (facilityScale) => facilityScale.facility,
    { cascade: ['insert', 'update', 'remove'] },
  )
  @JoinColumn({ name: 'command_center_id' })
  commandCenter: CommandCenterEntity;

  @ManyToOne(() => IndustryEntity, (industry) => industry.facilityList, {
    cascade: ['insert', 'update'],
  })
  @JoinColumn({ name: 'industry_id' })
  industry: IndustryEntity | null;

  @Column({ name: 'is_deleted', type: 'boolean', default: false })
  isDeleted: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => AccountEntity, (account) => account.facilityList)
  @JoinColumn({ name: 'edited_by' })
  editedBy: AccountEntity;

  @ManyToMany(
    () => FacilityAppendixEntity,
    (facilityAppendix) => facilityAppendix.facilityList,
  )
  @JoinTable({
    name: 'facility_appendix',
    joinColumn: { name: 'facility_id', referencedColumnName: 'id' },
    inverseJoinColumn: {
      name: 'appendix_id',
      referencedColumnName: 'id',
    },
  })
  legacyFacilityAppendixList: FacilityAppendixEntity[];

  @Column({
    name: 'facility_status',
    type: 'enum',
    enum: FacilityStatus,
    nullable: true,
    select: false,
  })
  legacyFacilityStatus?: FacilityStatus | null;

  @OneToMany(
    () => ManagementHistoryEntity,
    (facilityBatch) => facilityBatch.facility,
    {
      cascade: ['insert', 'update'],
    },
  )
  managementHistoryList: ManagementHistoryEntity[];

  @OneToMany(() => InspectionEntity, (inspection) => inspection.facility)
  inspectionList: InspectionEntity[];
}
