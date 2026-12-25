import { ApiProperty } from '@nestjs/swagger';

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

export class GetFieldStatisticResponse {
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
    type: 'array',
    description: 'Danh sách ngành nghề thuộc lĩnh vực',
    example: [
      {
        id: 'industry-id',
        name: 'Sản xuất sản phẩm từ gỗ',
        quantity: 20,
        appendix2Group1Count: 5,
        appendix2Group2Count: 15,
      },
    ],
  })
  industryList: {
    id: string;
    name: string;
    quantity: number;
    appendix2Group1Count: number;
    appendix2Group2Count: number;
  }[];
}
