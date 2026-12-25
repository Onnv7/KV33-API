import { Module } from '@nestjs/common';
import { CatalogService } from './application/catalog-service';
import { TypeOrmCatalogStore } from './infrastructure/typeorm-catalog-store';
import { CatalogController } from './presentation/catalog.controller';

@Module({
  controllers: [CatalogController],
  providers: [
    TypeOrmCatalogStore,
    {
      provide: CatalogService,
      inject: [TypeOrmCatalogStore],
      useFactory: (store: TypeOrmCatalogStore) => new CatalogService(store),
    },
  ],
})
export class CatalogModule {}
