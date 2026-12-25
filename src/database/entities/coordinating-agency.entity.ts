import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('coordinating_agency')
export class CoordinatingAgencyEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'name', length: 150, unique: true })
  name: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;
}
