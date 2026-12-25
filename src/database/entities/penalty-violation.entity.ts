import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { PenaltyEntity } from './penalty.entity';

@Entity({ name: 'penalty_violation' })
export class PenaltyViolationEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Hành vi vi phạm & căn cứ pháp lý của từng lỗi
  @Column({ name: 'violation_behavior', type: 'text' })
  violationBehavior: string;

  @Column({ name: 'legal_provision', type: 'varchar', nullable: true })
  legalProvision?: string;

  // Mức phạt riêng cho lỗi này
  @Column({
    name: 'fine_amount',
    type: 'decimal',
    precision: 10,
    scale: 3,
    nullable: true,
  })
  fineAmount?: number;

  @Column({ name: 'note', type: 'text', nullable: true })
  note?: string;

  @ManyToOne(() => PenaltyEntity, (penalty) => penalty.violationList, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'penalty_id' })
  penalty: PenaltyEntity;

  @Column({ name: 'is_deleted', type: 'boolean', default: false })
  isDeleted: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
