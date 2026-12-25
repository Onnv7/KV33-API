import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { InspectionEntity } from './inspection.entity';

@Entity({ name: 'inspection_reschedule' })
export class InspectionRescheduleEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'date', type: 'datetime' })
  date: Date;

  @ManyToOne(
    () => InspectionEntity,
    (inspection) => inspection.inspectionRescheduleList,
  )
  @JoinColumn({ name: 'inspection_id' })
  inspection: InspectionEntity;
}
