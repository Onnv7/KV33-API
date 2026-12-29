import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('ward')
export class WardEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'name', length: 150, unique: true })
  name: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;
}
