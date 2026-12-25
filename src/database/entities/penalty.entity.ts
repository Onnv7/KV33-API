import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { FacilityEntity } from './facility.entity';
import { AccountEntity } from './account.entity';
import { EnforcementStatus } from '../../shared/domain/enums';
import { PenaltyViolationEntity } from './penalty-violation.entity';

@Entity({ name: 'penalty' })
export class PenaltyEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Administrative violation record
  @Column({ name: 'record_number', type: 'varchar', nullable: true })
  recordNumber?: string;

  @Column({ name: 'record_issued_date', type: 'date', nullable: true })
  recordIssuedDate?: Date;

  @Column({ name: 'violation_time', type: 'timestamp', nullable: true })
  violationTime?: Date;

  @ManyToOne(() => AccountEntity)
  @JoinColumn({ name: 'account_id' })
  account: AccountEntity;

  // Verification record
  @Column({
    name: 'verification_record_number',
    type: 'varchar',
    nullable: true,
  })
  verificationRecordNumber?: string;

  @Column({ name: 'verification_record_date', type: 'date', nullable: true })
  verificationRecordDate?: Date;

  // Administrative penalty decision
  @Column({ name: 'decision_number', type: 'varchar', nullable: true })
  decisionNumber?: string;

  @Column({ name: 'decision_issued_date', type: 'date', nullable: true })
  decisionIssuedDate?: Date;

  @Column({ name: 'decision_issuer', type: 'varchar', nullable: true })
  decisionIssuer?: string;

  // Penalties and remedies
  @Column({ name: 'is_warning', type: 'boolean', default: false })
  isWarning: boolean;

  @Column({ name: 'is_monetary_fine', type: 'boolean', default: false })
  isMonetaryFine: boolean;

  @Column({ name: 'license_suspension_detail', type: 'text', nullable: true })
  licenseSuspensionDetail?: string;

  @Column({ name: 'confiscation_detail', type: 'text', nullable: true })
  confiscationDetail?: string;

  @Column({ name: 'is_deportation', type: 'boolean', default: false })
  isDeportation: boolean;

  @Column({ name: 'remedial_measures', type: 'text', nullable: true })
  remedialMeasures?: string;

  // Enforcement outcome
  @Column({ name: 'is_fine_paid', type: 'boolean', default: false })
  isFinePaid: boolean;

  @Column({ name: 'receipt_number', type: 'varchar', nullable: true })
  receiptNumber?: string;

  @Column({ name: 'executed_other_penalties', type: 'text', nullable: true })
  executedOtherPenalties?: EnforcementStatus;

  @Column({ name: 'executed_remedial_measures', type: 'text', nullable: true })
  executedRemedialMeasures?: EnforcementStatus;

  @ManyToOne(() => FacilityEntity)
  @JoinColumn({ name: 'facility_id' })
  facility: FacilityEntity;

  @Column({ name: 'note', type: 'text', nullable: true })
  note?: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToMany(() => PenaltyViolationEntity, (violation) => violation.penalty)
  violationList: PenaltyViolationEntity[];
}
