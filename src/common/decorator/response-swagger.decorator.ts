import { HttpCode, HttpStatus, Type, applyDecorators } from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiExtraModels,
  ApiOperation,
  ApiResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { ResponseAPI } from '../model/response-api.model';
import { Role } from '../constant/enum.constant';
import { AllowAllRoles } from './allow-all-roles.decorator';
import { HasAuthorize } from './role.decorator';

function getSchemaOptions(dataType: any): any {
  if (Array.isArray(dataType)) {
    return {
      type: 'array',
      items: { $ref: getSchemaPath(dataType[0]) },
    };
  } else {
    return {
      type: 'object',
      $ref: getSchemaPath(dataType),
    };
  }
}
const buildApiResponse = ({
  status,
  dataType,
}: {
  status: number;
  dataType?: Type<unknown> | Type<unknown>[];
}) => {
  const properties: Record<string, unknown> = {
    success: {
      type: 'boolean',
    },
    message: {
      type: 'string',
    },
    timestamp: {
      type: 'string',
      format: 'date-time',
    },
  };

  if (dataType) {
    const type = Array.isArray(dataType) ? dataType[0] : dataType;

    properties.data = {
      $ref: getSchemaPath(type),
    };
  }

  return {
    status,
    schema: {
      type: 'object',
      properties,
    },
  };
};
const buildSummary = ({
  summary,
  roles,
  allowedAllRoles,
}: {
  summary: string;
  roles: Role[];
  allowedAllRoles: boolean;
}) => {
  if (allowedAllRoles) {
    return `[All Roles] - ${summary}`;
  }

  if (roles.length > 0) {
    return `[Roles: ${roles.join(', ')}] - ${summary}`;
  }

  return `[Public] - ${summary}`;
};
interface ApiConfigOptions {
  summary?: string;
  dataType?: Type<unknown> | Type<unknown>[];
  status?: HttpStatus;

  roles?: Role[];
  allowedAllRoles?: boolean;

  file?: boolean;
}
export const ApiConfigApp = ({
  summary = '',
  dataType,
  status = HttpStatus.OK,
  roles = [],
  allowedAllRoles = false,
  file = false,
}: ApiConfigOptions = {}) => {
  const decorators: MethodDecorator[] = [
    HttpCode(status),

    ApiOperation({
      summary: buildSummary({
        summary,
        roles,
        allowedAllRoles,
      }),
    }),
  ];

  // =========================
  // RESPONSE
  // =========================

  const apiExtraModels = [
    ResponseAPI,
    ...(dataType ? [Array.isArray(dataType) ? dataType[0] : dataType] : []),
  ];

  const apiResponse = buildApiResponse({
    status,
    dataType,
  });

  decorators.push(ApiExtraModels(...apiExtraModels), ApiResponse(apiResponse));

  // =========================
  // FILE
  // =========================

  if (file) {
    decorators.push(
      ApiConsumes('multipart/form-data'),
      ApiBody({
        schema: {
          type: 'object',
          properties: {
            file: {
              type: 'string',
              format: 'binary',
            },
          },
          required: ['file'],
        },
      }),
    );
  }

  // =========================
  // AUTH
  // =========================

  if (allowedAllRoles) {
    decorators.push(AllowAllRoles());
  } else if (roles.length > 0) {
    decorators.push(HasAuthorize(roles));
  }

  return applyDecorators(...decorators);
};
