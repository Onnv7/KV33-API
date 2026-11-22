import { Entity, PrimaryGeneratedColumn, Column, ManyToMany } from 'typeorm';
import { FacilityAppendix } from '../common/constant/enum.constant';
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

  @ManyToMany(() => FacilityEntity, (facility) => facility.facilityAppendixList)
  facilityList: FacilityEntity[];
}
