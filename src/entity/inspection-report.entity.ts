import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  JoinColumn,
  OneToOne,
} from 'typeorm';
import {
  FacilityStatus,
  InspectionStatus,
  InspectionType,
} from '../common/constant/enum.constant';
import { InspectionEntity } from './inspection.entity';

@Entity('inspection_report')
export class InspectionReportEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'has_insurance', nullable: true })
  hasInsurance?: boolean;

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

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToOne(() => InspectionEntity, (inspection) => inspection.report)
  inspection: InspectionEntity;
}
