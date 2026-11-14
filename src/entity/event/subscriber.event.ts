import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { FacilitySubscriber } from './facility.event';

@Injectable()
export class TypeOrmSubscriberRegister {
  constructor(
    private readonly dataSource: DataSource,
    private readonly facilitySubscriber: FacilitySubscriber,
  ) {
    this.dataSource.subscribers.push(this.facilitySubscriber);
  }
}
