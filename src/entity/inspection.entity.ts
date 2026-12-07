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
  InspectionStatus,
  InspectionType,
} from '../common/constant/enum.constant';
import { AccountEntity } from './account.entity';
import { InspectionRescheduleEntity } from './inspection-reschedule.entity';
import { PenaltyEntity } from './penalty.entity';
import { InspectionReportEntity } from './inspection-report.entity';

@Entity('inspection')
export class InspectionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @ManyToOne(() => FacilityEntity, (facility) => facility.inspectionList)
  @JoinColumn({ name: 'facility_id' })
  facility: FacilityEntity;

  @Column({ name: 'type', enum: InspectionType, type: 'enum' })
  type: InspectionType;

  @Column({ name: 'status', type: 'enum', enum: InspectionStatus })
  status: InspectionStatus;

  @ManyToOne(() => AccountEntity, (account) => account.inspectionList)
  @JoinColumn({ name: 'account_id' })
  account: AccountEntity;

  @OneToOne(() => InspectionReportEntity, (report) => report.inspection)
  @JoinColumn({ name: 'report_id' })
  report: InspectionReportEntity;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  //======================
  @OneToMany(
    () => InspectionRescheduleEntity,
    (inspectionReschedule) => inspectionReschedule.inspection,
    { cascade: ['insert', 'remove'] },
  )
  inspectionRescheduleList: InspectionRescheduleEntity[];

  @OneToMany(() => PenaltyEntity, (penalty) => penalty.inspection, {
    cascade: ['insert'],
  })
  penaltyList: PenaltyEntity[];
}
