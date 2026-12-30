import { applyDecorators, HttpStatus } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiProperty,
  ApiPropertyOptional,
  ApiQuery,
} from '@nestjs/swagger';
import type { OpenAPIObject } from '@nestjs/swagger';
import { Role } from '../../../shared/domain/enums';
import { ApiConfigApp } from '../../../shared/http/decorators/response-swagger.decorator';
import {
  dateFormats,
  maxTextEdits,
  numberFormats,
  sourceIds,
  type DailyWordConfig,
  type FieldType,
  type Option,
  type Outline,
  type SourceId,
  type TextEdit,
} from '../domain/daily-word';

export const wordMime =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const warningsHeader = 'X-Daily-Word-Warnings';

type SchemaObject = Exclude<
  NonNullable<OpenAPIObject['components']>['schemas'][string],
  { $ref: string }
>;

const text: SchemaObject = { type: 'string' };
const array = (items: SchemaObject): SchemaObject => ({ type: 'array', items });
const choices = (values: readonly string[]): SchemaObject => ({
  type: 'string',
  enum: [...values],
});
const object = (properties: Record<string, SchemaObject>) => ({
  type: 'object' as const,
  properties,
  required: Object.keys(properties),
});
const dictionary = (additionalProperties: SchemaObject): SchemaObject => ({
  type: 'object',
  additionalProperties,
});

const filters = array({
  oneOf: [
    object({
      fieldId: text,
      op: choices(['includes']),
      optionIds: array(text),
    }),
    object({ fieldId: text, op: choices(['isTrue', 'isFalse', 'nonEmpty']) }),
    object({ fieldId: text, op: choices(['contains']), text }),
  ],
});
const source = choices(sourceIds);
const configSchema = object({
  placeholders: dictionary({
    oneOf: [
      object({ kind: choices(['date']), format: choices(dateFormats) }),
      object({ kind: choices(['text']), text }),
      object({
        kind: choices(['count']),
        source,
        filters,
        format: choices(numberFormats),
      }),
      object({
        kind: choices(['sum']),
        source,
        fieldId: text,
        filters,
        format: choices(numberFormats),
      }),
      object({
        kind: choices(['list']),
        source,
        filters,
        item: text,
        fallbackItem: {
          ...object({ whenZero: text, item: text }),
          nullable: true,
        },
        separator: text,
        lastSeparator: text,
        empty: text,
      }),
    ],
  }),
  tables: dictionary(
    object({
      source,
      filters,
      sortBy: array(text),
      cells: array({
        oneOf: [
          object({ kind: choices(['template']), text }),
          object({ kind: choices(['mark']), filters, mark: text }),
        ],
      }),
      whenEmpty: choices(['remove', 'keep']),
    }),
  ),
});

export class TemplateSettingsRequest {
  @ApiProperty({ allOf: [configSchema] }) config: DailyWordConfig;
  @ApiProperty() red: boolean;
  @ApiProperty() dropZeroLines: boolean;
  @ApiProperty({ example: '{dd}.{MM}.PCCC.KV33' }) outputName: string;
}

export class TemplateResponse extends TemplateSettingsRequest {
  @ApiProperty() fileName: string;
  @ApiProperty({ format: 'date-time' }) uploadedAt: string;
  @ApiProperty() hasPrevious: boolean;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  previousUploadedAt: string | null;
  @ApiProperty({ type: [String] }) keys: string[];
  @ApiProperty({ type: [String] }) tables: string[];
}

const index: SchemaObject = { type: 'integer', minimum: 0 };
const textPath: SchemaObject = {
  oneOf: [
    object({ kind: choices(['paragraph']), body: index }),
    object({ kind: choices(['cell']), body: index, row: index, cell: index }),
  ],
};
const nullableIndex: SchemaObject = { ...index, nullable: true };

export class TextEditsRequest {
  @ApiProperty({
    allOf: [
      {
        ...array(object({ path: textPath, expected: text, text })),
        minItems: 1,
        maxItems: maxTextEdits,
      },
    ],
  })
  edits: TextEdit[];
}

const flag: SchemaObject = { type: 'boolean' };
const segments = array({
  oneOf: [
    object({ text }),
    object({ key: text, value: text, zero: flag, configured: flag }),
  ],
});
const outlineBlock = {
  oneOf: [
    object({
      kind: choices(['paragraph']),
      path: textPath,
      text,
      segments,
      dropped: flag,
    }),
    object({
      kind: choices(['table']),
      body: index,
      key: { ...text, nullable: true },
      removed: flag,
      rows: array(
        object({
          cells: array(segments),
          generated: flag,
          row: nullableIndex,
          texts: { ...array(text), nullable: true },
        }),
      ),
    }),
  ],
};

export class OutlineResponse implements Outline {
  @ApiProperty({ format: 'date' }) date: string;
  @ApiProperty({ type: 'array', items: outlineBlock })
  blocks: Outline['blocks'];
  @ApiProperty({ type: [String] }) warnings: string[];
  @ApiProperty({ type: String, nullable: true }) error: string | null;
}

export class ReportFileResponse {
  @ApiProperty() id: string;
  @ApiProperty({ format: 'date' }) reportDate: string;
  @ApiProperty() fileName: string;
  @ApiProperty({ format: 'date-time' }) createdAt: string;
  @ApiProperty({ type: 'integer' }) size: number;
  @ApiProperty() automatic: boolean;
}

class FieldOption {
  @ApiProperty() id: string;
  @ApiProperty() label: string;
}

class SourceField {
  @ApiProperty() id: string;
  @ApiProperty() label: string;
  @ApiProperty({
    enum: ['number', 'money', 'text', 'boolean', 'date', 'select', 'multi'],
  })
  type: FieldType;
  @ApiPropertyOptional({ type: [FieldOption] }) options?: Option[];
}

class DataSource {
  @ApiProperty({ enum: sourceIds }) id: SourceId;
  @ApiProperty() label: string;
  @ApiProperty({ type: [SourceField] }) fields: SourceField[];
}

export class SourcesResponse {
  @ApiProperty({ type: [DataSource] }) sources: DataSource[];
}

export function ApiWordFile(summary: string, preview = false) {
  return applyDecorators(
    ApiConfigApp({ summary, roles: [Role.ADMIN], status: HttpStatus.OK }),
    ApiOkResponse({
      content: { [wordMime]: { schema: { type: 'string', format: 'binary' } } },
      headers: preview
        ? {
            [warningsHeader]: {
              description:
                'Cảnh báo về các khóa chưa cấu hình, được mã hóa URL.',
              schema: { type: 'string' },
            },
          }
        : undefined,
    }),
  );
}

export function ApiReportDate() {
  return ApiQuery({
    name: 'date',
    required: false,
    schema: { type: 'string', format: 'date' },
  });
}
