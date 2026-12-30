import { Module } from '@nestjs/common';
import { FiguresModule } from '../figures/figures.module';
import { TypeOrmFiguresStore } from '../figures/infrastructure/typeorm-figures-store';
import { FiguresRandomService } from './application/figures-random-service';
import { FiguresRandomScheduler } from './infrastructure/figures-random-scheduler';
import { TypeOrmFiguresRandomStore } from './infrastructure/typeorm-figures-random-store';
import { FiguresRandomController } from './presentation/figures-random.controller';

@Module({
  imports: [FiguresModule],
  controllers: [FiguresRandomController],
  exports: [TypeOrmFiguresRandomStore],
  providers: [
    TypeOrmFiguresRandomStore,
    FiguresRandomScheduler,
    {
      provide: FiguresRandomService,
      inject: [TypeOrmFiguresRandomStore, TypeOrmFiguresStore],
      useFactory: (
        store: TypeOrmFiguresRandomStore,
        figures: TypeOrmFiguresStore,
      ) => new FiguresRandomService(store, figures),
    },
  ],
})
export class FiguresRandomModule {}
