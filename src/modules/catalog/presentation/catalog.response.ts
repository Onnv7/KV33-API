import { ApiProperty } from '@nestjs/swagger';

export class CatalogItemResponse {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
}

export class ListedCatalogItemResponse extends CatalogItemResponse {
  @ApiProperty() isActive: boolean;
}

export class ManagedCatalogItemResponse extends ListedCatalogItemResponse {
  @ApiProperty() inUse: boolean;
}
