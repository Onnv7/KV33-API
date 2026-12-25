import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class UpdateIndustryListRequest {
  @ApiProperty({ example: 'Lĩnh vực cơ sở văn hóa, thể thao, du lịch 1' })
  @IsNotEmpty()
  @IsString()
  name: string;

  @ApiProperty({
    example: [
      { name: 'Ngành 1', code: 'NGANH_1' },
      { name: 'Ngành 2', code: 'NGANH_2' },
    ],
  })
  @IsNotEmpty()
  @IsString({ each: true })
  industryList: {
    name: string;
    code: string;
  }[];
}
