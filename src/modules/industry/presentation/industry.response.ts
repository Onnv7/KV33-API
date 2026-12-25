import { ApiProperty } from '@nestjs/swagger';
import { FieldEntity } from '../../../database/entities/field.entity';
import { IndustryEntity } from '../../../database/entities/industry.entity';

export class FieldResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  code: string;
}

export class IndustryResponse {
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

  static fromFieldEntityList(
    fieldEntityList: FieldEntity[],
  ): GetIndustryListResponse[] {
    return fieldEntityList.map((fieldEntity) => {
      const response = new GetIndustryListResponse();
      response.field = {
        id: fieldEntity.id,
        name: fieldEntity.name,
        code: fieldEntity.code,
      };
      response.industries = fieldEntity.industryList.map((industry) => ({
        id: industry.id,
        name: industry.name,
        code: industry.code,
      }));
      return response;
    });
  }
}

export class GetIndustryByFieldCodeResponse {
  @ApiProperty({ type: () => [IndustryResponse] })
  industryList: IndustryResponse[];

  static fromIndustryEntityList(
    industryEntityList: IndustryEntity[],
  ): GetIndustryByFieldCodeResponse {
    const data = new GetIndustryByFieldCodeResponse();
    data.industryList = industryEntityList.map(
      (industry) =>
        ({
          id: industry.id,
          name: industry.name,
          code: industry.code,
        }) as IndustryResponse,
    );
    return data;
  }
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
