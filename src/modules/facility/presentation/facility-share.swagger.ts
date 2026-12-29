import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiGoneResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiProperty,
  ApiQuery,
  getSchemaPath,
  ApiExtraModels,
} from '@nestjs/swagger';
import { maxShareMinutes } from '../domain/facility-share';

class ShareLinkResponse {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ minLength: 43, maxLength: 43 })
  token: string;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: string;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expiresAt: string | null;

  @ApiProperty({ type: String, nullable: true })
  createdByName: string | null;

  @ApiProperty({ type: 'integer', minimum: 0 })
  viewCount: number;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  lastViewedAt: string | null;
}

const facility = () => ApiParam({ name: 'facilityId', format: 'uuid' });
const batch = () => ApiQuery({ name: 'batchId', required: true });
const shareNotFound = () =>
  ApiNotFoundResponse({
    description: 'Link chia sẻ không tồn tại hoặc đã bị hủy.',
  });
const shareExpired = () =>
  ApiGoneResponse({ description: 'Link chia sẻ đã hết hạn.' });

export const ApiCreateShare = () =>
  applyDecorators(
    ApiOperation({ summary: 'Tạo link chia sẻ cơ sở' }),
    facility(),
    batch(),
    ApiBody({
      schema: {
        type: 'object',
        required: ['durationMinutes'],
        properties: {
          durationMinutes: {
            type: 'integer',
            minimum: 1,
            maximum: maxShareMinutes,
            nullable: true,
            description: 'Thời hạn tính theo phút. Giá trị null là vĩnh viễn.',
          },
        },
      },
    }),
    ApiExtraModels(ShareLinkResponse),
    ApiCreatedResponse({
      schema: {
        properties: { data: { $ref: getSchemaPath(ShareLinkResponse) } },
      },
    }),
    ApiBadRequestResponse(),
    ApiNotFoundResponse(),
  );

export const ApiListShares = () =>
  applyDecorators(
    ApiOperation({ summary: 'Danh sách link chia sẻ đang hoạt động' }),
    facility(),
    batch(),
    ApiExtraModels(ShareLinkResponse),
    ApiOkResponse({
      schema: {
        properties: {
          data: {
            type: 'array',
            items: { $ref: getSchemaPath(ShareLinkResponse) },
          },
        },
      },
    }),
    ApiBadRequestResponse(),
    ApiNotFoundResponse(),
  );

export const ApiRevokeShare = () =>
  applyDecorators(
    ApiOperation({ summary: 'Hủy link chia sẻ cơ sở' }),
    ApiParam({ name: 'id', format: 'uuid' }),
    ApiNoContentResponse(),
    ApiBadRequestResponse(),
    ApiForbiddenResponse(),
    shareNotFound(),
  );

class PublicShareField {
  @ApiProperty()
  label: string;

  @ApiProperty()
  value: string;
}

class PublicShareFacility {
  @ApiProperty()
  name: string;

  @ApiProperty()
  batchName: string;

  @ApiProperty({ type: [PublicShareField] })
  fields: PublicShareField[];
}

class PublicSharePlan {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ type: String, nullable: true })
  caption: string | null;
}

class PublicShareResponse {
  @ApiProperty({ type: PublicShareFacility })
  facility: PublicShareFacility;

  @ApiProperty({ type: [PublicSharePlan] })
  plans: PublicSharePlan[];

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  expiresAt: string | null;
}

export const ApiPublicShare = () =>
  applyDecorators(
    ApiOperation({ summary: 'Xem thông tin cơ sở qua link chia sẻ' }),
    ApiExtraModels(PublicShareResponse),
    ApiOkResponse({
      schema: {
        properties: { data: { $ref: getSchemaPath(PublicShareResponse) } },
      },
    }),
    shareNotFound(),
    shareExpired(),
  );

export const ApiPublicShareImage = (summary: string) =>
  applyDecorators(
    ApiOperation({ summary }),
    ApiProduces('image/jpeg', 'image/png', 'image/webp'),
    ApiOkResponse({ schema: { type: 'string', format: 'binary' } }),
    ApiNotFoundResponse({
      description: 'Không tìm thấy link chia sẻ hoặc ảnh.',
    }),
    shareExpired(),
  );
