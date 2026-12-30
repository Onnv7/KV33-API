import { CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

@Entity('figures_reminder_slot')
export class FiguresReminderSlotEntity {
  @PrimaryColumn({ type: 'date' })
  day: string;

  @PrimaryColumn({ type: 'varchar', length: 5 })
  time: string;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;
}
