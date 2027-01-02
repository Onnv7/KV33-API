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
import { FacilityEntity } from './facility.entity';
import { CoordinatingAgencyEntity } from './coordinating-agency.entity';
import { InspectionTypeEntity } from './inspection-type.entity';
import { AccountEntity } from './account.entity';
import { InspectionRescheduleEntity } from './inspection-reschedule.entity';
import { PenaltyEntity } from './penalty.entity';
import type { CustomValue } from '../../modules/table-column/domain/table-column';
import type { FacilityReportSnapshot } from '../../modules/report/infrastructure/facility-report-snapshot';

@Entity('inspection')
export class InspectionEntity {
  @Column({ name: 'source_snapshot', type: 'json', nullable: true })
  sourceSnapshot: Record<string, CustomValue | null> | null;

  @Column({ name: 'schedule_values', type: 'json', nullable: true })
  scheduleValues: Record<string, CustomValue> | null;

  @Column({ name: 'custom_values', type: 'json', nullable: true })
  customValues: Record<string, CustomValue> | null;

  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => FacilityEntity, (facility) => facility.inspectionList)
  @JoinColumn({ name: 'facility_id' })
  facility: FacilityEntity;

  @Column({ name: 'has_insurance', type: 'boolean', nullable: true })
  legacyHasInsurance?: boolean | null;

  @Column({ name: 'insurance_required', type: 'boolean', nullable: true })
  insuranceRequired?: boolean | null;

  @ManyToMany(() => CoordinatingAgencyEntity)
  @JoinTable({
    name: 'inspection_coordinating_agency',
    joinColumn: { name: 'inspection_id' },
    inverseJoinColumn: { name: 'agency_id' },
  })
  legacyCoordinatingAgencies: CoordinatingAgencyEntity[];

  @ManyToOne(() => InspectionTypeEntity, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'type_id' })
  type: InspectionTypeEntity;

  @Column({
    name: 'facility_status',
    type: 'varchar',
    length: 36,
    nullable: true,
  })
  facilityStatus: string | null;

  @Column({ name: 'appendix2', type: 'varchar', length: 36, nullable: true })
  appendix2: string | null;

  @Column({ name: 'facility_snapshot', type: 'json', nullable: true })
  facilitySnapshot: FacilityReportSnapshot | null;

  @Column({ name: 'guideline_count', type: 'int', nullable: true })
  legacyGuidelineCount?: number | null;

  @Column({ name: 'note', type: 'text', nullable: true })
  note?: string | null;

  @Column({ name: 'registration_note', type: 'text', nullable: true })
  registrationNote?: string;

  @ManyToOne(() => AccountEntity, (account) => account.inspectionList)
  @JoinColumn({ name: 'account_id' })
  account: AccountEntity;

  @OneToOne(() => PenaltyEntity)
  @JoinColumn({ name: 'penalty_id' })
  penalty: PenaltyEntity | null;

  // The day of the visit; a late report has a later reportedAt.
  @Column({ name: 'inspected_on', type: 'date', nullable: true })
  inspectedOn?: string | null;

  @Column({ name: 'reportedAt', type: 'datetime', nullable: true })
  reportedAt?: Date | null;

  @Column({ name: 'postponed_at', type: 'datetime', nullable: true })
  postponedAt?: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @ManyToOne(() => AccountEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'edited_by' })
  editedBy?: AccountEntity | null;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToMany(
    () => InspectionRescheduleEntity,
    (inspectionReschedule) => inspectionReschedule.inspection,
    { cascade: ['insert'] },
  )
  inspectionRescheduleList: InspectionRescheduleEntity[];
}
