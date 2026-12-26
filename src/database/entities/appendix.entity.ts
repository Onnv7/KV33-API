import { Entity, PrimaryGeneratedColumn, Column, ManyToMany } from 'typeorm';
import { FacilityAppendix } from '../../shared/domain/enums';
import { FacilityEntity } from './facility.entity';

@Entity('appendix')
export class AppendixEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    type: 'enum',
    enum: FacilityAppendix,
    name: 'name',
    unique: true,
  })
  name: FacilityAppendix;

  @ManyToMany(
    () => FacilityEntity,
    (facility) => facility.legacyFacilityAppendixList,
  )
  facilityList: FacilityEntity[];
}
