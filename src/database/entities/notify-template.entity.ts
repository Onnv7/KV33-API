import { Column, Entity, PrimaryColumn } from 'typeorm';
import {
  reminderKinds,
  type ReminderKind,
} from '../../modules/notify/domain/notify';

@Entity('notify_template')
export class NotifyTemplateEntity {
  @PrimaryColumn({ type: 'varchar', length: 16 })
  channel: 'zalo';

  @PrimaryColumn({ type: 'enum', enum: reminderKinds })
  kind: ReminderKind;

  @Column({ type: 'text' })
  text: string;
}
