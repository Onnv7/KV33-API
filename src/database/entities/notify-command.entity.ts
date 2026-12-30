import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import type { PlaceholderSource } from '../../modules/daily-word/domain/daily-word';
import type { Period } from '../../modules/notify/domain/notify';
import type { Role } from '../../shared/domain/enums';

@Entity('notify_command')
@Unique(['channel', 'name'])
export class NotifyCommandEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 16 })
  channel: 'zalo';

  @Column({ type: 'varchar', length: 20 })
  name: string;

  @Column({ length: 255 })
  description: string;

  @Column({ type: 'json' })
  roles: Role[];

  @Column({ type: 'text' })
  reply: string;

  @Column({ default: true })
  enabled: boolean;

  @Column({ type: 'json', nullable: true })
  blocks: Record<string, PlaceholderSource> | null;

  @Column({ type: 'varchar', length: 16, default: 'today' })
  period: Period;

  @Column({ default: false })
  mine: boolean;
}
