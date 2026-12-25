import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
} from 'typeorm';
import { FacilityEntity } from './facility.entity';

@Entity('facility_scale')
export class FacilityScaleEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'number_of_floors' })
  numberOfFloors: number;

  @Column({ name: 'total_area' })
  totalArea: number;

  @Column({ name: 'volume' })
  volume: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToOne(() => FacilityEntity, (facility) => facility.facilityScale, {
    onDelete: 'CASCADE',
  })
  facility: FacilityEntity;
}
