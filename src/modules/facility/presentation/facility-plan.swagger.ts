import { applyDecorators } from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiProperty,
  ApiQuery,
  getSchemaPath,
} from '@nestjs/swagger';
import { AllowAllRoles } from '../../../shared/http/decorators/allow-all-roles.decorator';
import type { Role } from '../../../shared/domain/enums';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import {
  maxPlanCaptionLength,
  maxPlanImages,
  planMimeTypes,
} from '../domain/facility-plan';

export class FacilityPlanResponse {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({
    type: String,
    nullable: true,
    maxLength: maxPlanCaptionLength,
  })
  caption: string | null;

  @ApiProperty()
  position: number;

  @ApiProperty()
  size: number;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: String, nullable: true })
  uploadedByName: string | null;
}

export class FacilityPlanUsageResponse {
  @ApiProperty()
  count: number;

  @ApiProperty()
  bytes: number;
}

export function ApiPlanFacility() {
  return applyDecorators(
    ApiParam({
      name: 'facilityId',
      schema: { type: 'string', format: 'uuid' },
    }),
    ApiQuery({
      name: 'batchId',
      required: true,
      description: 'Đợt quản lý dùng để kiểm tra quyền truy cập cơ sở.',
    }),
  );
}

export function ApiPlanImage() {
  return applyDecorators(
    ApiPlanFacility(),
    ApiParam({ name: 'imageId', schema: { type: 'string', format: 'uuid' } }),
  );
}

export function ApiPlanUpload() {
  return applyDecorators(
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: {
        type: 'object',
        required: ['image', 'thumb'],
        properties: {
          image: {
            type: 'string',
            format: 'binary',
            description: 'JPEG, PNG hoặc WebP, tối đa 2 MB.',
          },
          thumb: {
            type: 'string',
            format: 'binary',
            description: 'JPEG, PNG hoặc WebP, tối đa 300 KB.',
          },
          caption: { type: 'string', maxLength: maxPlanCaptionLength },
        },
      },
    }),
  );
}

export function ApiPlanCaption() {
  return ApiBody({
    schema: {
      type: 'object',
      required: ['caption'],
      properties: {
        caption: {
          type: 'string',
          nullable: true,
          maxLength: maxPlanCaptionLength,
        },
      },
    },
  });
}

export function ApiPlanOrder() {
  return ApiBody({
    schema: {
      type: 'object',
      required: ['ids'],
      properties: {
        ids: {
          type: 'array',
          maxItems: maxPlanImages,
          uniqueItems: true,
          items: { type: 'string', format: 'uuid' },
        },
      },
    },
  });
}

export function ApiPlanList(summary: string, roles: Role[] = []) {
  return applyDecorators(
    ApiPlanFacility(),
    ApiConfigApp({
      summary,
      roles,
      allowedAllRoles: roles.length === 0,
      dataType: FacilityPlanResponse,
    }),
    ApiOkResponse({
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          message: { type: 'string' },
          timestamp: { type: 'string', format: 'date-time' },
          data: {
            type: 'array',
            items: { $ref: getSchemaPath(FacilityPlanResponse) },
          },
        },
      },
    }),
  );
}

export function ApiPlanFile(summary: string) {
  return applyDecorators(
    ApiPlanImage(),
    AllowAllRoles(),
    ApiOperation({ summary }),
    ApiProduces(...planMimeTypes),
    ApiOkResponse({
      schema: { type: 'string', format: 'binary' },
      headers: {
        'Cache-Control': {
          schema: { type: 'string', example: 'private, max-age=86400' },
        },
      },
    }),
  );
}
