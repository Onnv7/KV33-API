import { ApiProperty } from '@nestjs/swagger';

export class ManagedFieldResponse {
  @ApiProperty() id: string;
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty() isActive: boolean;
  @ApiProperty() inUse: boolean;
}

export class ManagedIndustryResponse extends ManagedFieldResponse {
  @ApiProperty() fieldId: string;
  @ApiProperty() fieldName: string;
}

class FieldResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  code: string;
}

class IndustryResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  code: string;
}

export class GetIndustryListResponse {
  @ApiProperty({ type: () => FieldResponse })
  field: FieldResponse;

  @ApiProperty({ type: () => [IndustryResponse] })
  industries: IndustryResponse[];
}

export class GetIndustryByFieldCodeResponse {
  @ApiProperty({ type: () => [IndustryResponse] })
  industryList: IndustryResponse[];
}

class IndustryCountResponse {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() quantity: number;
  @ApiProperty({ type: Object, additionalProperties: { type: 'number' } })
  counts: Record<string, number>;
}

class AppendixOptionResponse {
  @ApiProperty() id: string;
  @ApiProperty() label: string;
  @ApiProperty() hidden: boolean;
}

class AppendixColumnResponse {
  @ApiProperty() id: string;
  @ApiProperty() label: string;
  @ApiProperty({ type: [AppendixOptionResponse] })
  options: AppendixOptionResponse[];
}

class FieldStatisticResponse {
  @ApiProperty({ type: Object, additionalProperties: { type: 'number' } })
  counts: Record<string, number>;
  @ApiProperty({
    example: '13ca9d4b-1041-44a8-bf35-b8c1792c2811',
    description: 'ID của lĩnh vực',
  })
  id: string;

  @ApiProperty({
    example: 'Công nghiệp sản xuất',
    description: 'Tên lĩnh vực',
  })
  name: string;

  @ApiProperty({
    example: 45,
    description: 'Số lượng cơ sở thuộc lĩnh vực này',
  })
  quantity: number;

  @ApiProperty({
    type: [IndustryCountResponse],
    description: 'Danh sách ngành nghề thuộc lĩnh vực',
    example: [
      {
        id: 'industry-id',
        name: 'Sản xuất sản phẩm từ gỗ',
        quantity: 20,
        counts: {},
      },
    ],
  })
  industryList: IndustryCountResponse[];
}

export class GetFieldStatisticResponse {
  @ApiProperty({ type: [FieldStatisticResponse] })
  fields: FieldStatisticResponse[];
  @ApiProperty({ type: AppendixColumnResponse, nullable: true })
  appendixColumn: AppendixColumnResponse | null;
}
