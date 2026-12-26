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

  @Column({
    name: 'number_of_floors',
    type: 'int',
    nullable: true,
    select: false,
  })
  legacyNumberOfFloors?: number | null;

  @Column({ name: 'total_area', type: 'int', nullable: true, select: false })
  legacyTotalArea?: number | null;

  @Column({ name: 'volume', type: 'int', nullable: true, select: false })
  legacyVolume?: number | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToOne(() => FacilityEntity, (facility) => facility.legacyFacilityScale, {
    onDelete: 'CASCADE',
  })
  facility: FacilityEntity;
}
