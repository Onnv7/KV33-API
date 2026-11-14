import { applyDecorators } from '@nestjs/common';
import { ApiQuery, ApiQueryOptions } from '@nestjs/swagger';

interface IQuery {
  name: string;
  example?: any;
  required?: boolean;
  enum?: Record<string, string | number>;
  type?: StringConstructor | NumberConstructor | BooleanConstructor;
  isArray?: boolean;
  description?: string;
}

export const ApiQueryURL = (queries: IQuery[]) => {
  if (!queries) {
    return null;
  }

  const queryList = queries.map((item) => {
    return ApiQuery({
      name: item.name,
      example: item.example,
      required: item.required ?? false,
      enum: item.enum ? Object.values(item.enum) : undefined,
      type: item.type ?? String,
      isArray: item.isArray ?? false,
      style: item.isArray ? 'form' : undefined,
      explode: item.isArray ? true : undefined,
      description: item.description,
    });
  });

  return applyDecorators(...queryList);
};
