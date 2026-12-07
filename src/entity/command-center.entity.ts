import { Column, Entity, OneToOne, PrimaryGeneratedColumn } from 'typeorm';
import { FacilityEntity } from './facility.entity';

@Entity('command_center')
export class CommandCenterEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'code', unique: true, nullable: true })
  code: string;

  @Column({ name: 'is_db_declared', default: false })
  isDbDeclared: boolean;

  @Column({
    name: 'is_transmission_commitment',
    default: false,
  })
  isTransmissionCommitted: boolean;

  @Column({
    name: 'has_installed_transmission',
    default: false,
  })
  hasInstalledTransmission: boolean;

  @OneToOne(() => FacilityEntity, (facility) => facility.commandCenter, {
    onDelete: 'CASCADE',
  })
  facility: FacilityEntity;
}
