import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import {
  reminderKinds,
  type ReminderKind,
} from '../../modules/notify/domain/notify';
import { NotifyLinkEntity } from './notify-link.entity';

@Entity('notify_reminder')
@Unique(['linkId', 'kind'])
export class NotifyReminderEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  linkId: string;

  @ManyToOne(() => NotifyLinkEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'linkId' })
  link: NotifyLinkEntity;

  @Column({ type: 'enum', enum: reminderKinds })
  kind: ReminderKind;

  @Column({ default: false })
  enabled: boolean;

  @Column({ type: 'char', length: 5 })
  time: string;

  @Column({ type: 'int', default: 0 })
  daysBefore: number;

  @Column({ type: 'date', nullable: true })
  lastSentOn: string | null;
}
