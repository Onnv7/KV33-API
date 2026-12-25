import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { FacilitySubscriber } from './facility.subscriber';

@Injectable()
export class TypeOrmSubscriberRegister {
  constructor(
    private readonly dataSource: DataSource,
    private readonly facilitySubscriber: FacilitySubscriber,
  ) {
    this.dataSource.subscribers.push(this.facilitySubscriber);
  }
}
