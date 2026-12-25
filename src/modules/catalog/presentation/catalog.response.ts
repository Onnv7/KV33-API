import { ApiProperty } from '@nestjs/swagger';

export class CatalogItemResponse {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
}

export class ManagedCatalogItemResponse extends CatalogItemResponse {
  @ApiProperty() isActive: boolean;
  @ApiProperty() inUse: boolean;
}
