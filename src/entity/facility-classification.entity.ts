import { Entity, PrimaryGeneratedColumn, Column, ManyToMany } from 'typeorm';
import { FacilityClassification } from '../common/constant/enum.constant';
import { FacilityEntity } from './facility.entity';

@Entity('facility_classification')
export class FacilityClassificationEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    type: 'enum',
    enum: FacilityClassification,
    name: 'name',
    unique: true,
  })
  name: FacilityClassification;

  @ManyToMany(
    () => FacilityEntity,
    (facility) => facility.facilityClassifications,
  )
  facilities: FacilityEntity[];
}
