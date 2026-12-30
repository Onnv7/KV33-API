import { randomUUID } from 'node:crypto';
import { normalizeRules } from '../domain/column-rules';
import { builtinFields, updateBuiltinFields } from '../domain/builtin-columns';
import {
  columnColors,
  facilitySourceKeys,
  isLockedSource,
  type ColumnColor,
  type ColumnOption,
  type ColumnRules,
  type ColumnTable,
  type ColumnType,
  type FieldInput,
  type TableColumn,
  TableColumnError,
  hasOptions,
  normalizeLabel,
} from '../domain/table-column';
import type { TableColumnStore } from './table-column-port';

type OptionInput = Omit<ColumnOption, 'id'> & { id?: string };

export type AddTableColumn = {
  sourceKey?: string | null;
  label: string;
  color?: ColumnColor | null;
  groupId?: string | null;
  type: ColumnType;
  required: boolean;
  rules?: ColumnRules;
  options: OptionInput[];
};

export type UpdateTableColumn = Partial<AddTableColumn> & {
  hidden?: boolean;
  fields?: FieldInput[];
};

function validateColor(color: unknown) {
  if (
    color !== undefined &&
    color !== null &&
    !columnColors.includes(color as ColumnColor)
  )
    throw new TableColumnError('invalid');
}

function uniqueLabel(columns: TableColumn[], label: string, id?: string) {
  const normalized = normalizeLabel(label);
  if (
    columns.some(
      (column) =>
        column.id !== id &&
        column.label.toLowerCase() === normalized.toLowerCase(),
    )
  ) {
    throw new TableColumnError('duplicate');
  }
  return normalized;
}

function normalizeOptions(
  type: ColumnType,
  inputs: OptionInput[],
  existing: ColumnOption[] = [],
): ColumnOption[] {
  if (!hasOptions(type)) {
    if (inputs.length) throw new TableColumnError('invalid');
    return [];
  }
  if (inputs.length > 100 || !inputs.some((option) => !option.hidden)) {
    throw new TableColumnError('invalid');
  }

  const labels = new Set<string>();
  const ids = new Set<string>();
  return inputs.map(({ id, label, hidden }) => {
    if (
      id !== undefined &&
      (ids.has(id) || !existing.some((option) => option.id === id))
    ) {
      throw new TableColumnError('invalid');
    }
    const normalized = normalizeLabel(label);
    const folded = normalized.toLowerCase();
    if (labels.has(folded)) throw new TableColumnError('duplicate');
    const optionId = id ?? randomUUID();
    ids.add(optionId);
    labels.add(folded);
    return { id: optionId, label: normalized, hidden };
  });
}

export class TableColumnService {
  constructor(private readonly store: TableColumnStore) {}

  list(table: ColumnTable) {
    return this.store.list(table);
  }

  manage(table: ColumnTable) {
    return this.store.manage(table);
  }

  async groups(table: ColumnTable) {
    return (await this.store.groups(table)).map(({ id, name }) => ({
      id,
      name,
    }));
  }

  async addGroup(table: ColumnTable, name: string) {
    const id = randomUUID();
    let normalized = '';
    await this.store.change(table, async ({ groups, saveGroups }) => {
      normalized = this.groupName(groups, name);
      if (groups.length >= 20) throw new TableColumnError('invalid');
      await saveGroups([
        {
          id,
          name: normalized,
          position: groups.length
            ? Math.max(...groups.map((group) => group.position)) + 1
            : 0,
        },
      ]);
    });
    return { id, name: normalized };
  }

  updateGroup(table: ColumnTable, id: string, name: string) {
    return this.store.change(table, async ({ groups, saveGroups }) => {
      const group = groups.find((item) => item.id === id);
      if (!group) throw new TableColumnError('not-found');
      await saveGroups([{ ...group, name: this.groupName(groups, name, id) }]);
    });
  }

  removeGroup(table: ColumnTable, id: string) {
    return this.store.change(table, async ({ groups, removeGroup }) => {
      if (!groups.some((group) => group.id === id))
        throw new TableColumnError('not-found');
      await removeGroup(id);
    });
  }

  layout(table: ColumnTable, layout: { id: string; columnIds: string[] }[]) {
    return this.store.change(
      table,
      async ({ groups, columns, saveGroups, save }) => {
        const groupIds = new Set(layout.map((group) => group.id));
        const ids = layout.flatMap((group) => group.columnIds);
        if (
          layout.length !== groups.length ||
          groupIds.size !== groups.length ||
          groups.some((group) => !groupIds.has(group.id)) ||
          new Set(ids).size !== ids.length ||
          ids.some((id) => !columns.some((column) => column.id === id))
        )
          throw new TableColumnError('invalid');
        const updates = columns.map((column): typeof column => ({
          ...column,
          groupId: null,
        }));
        for (const group of layout) {
          const selected = group.columnIds.map((id) =>
            updates.find((column) => column.id === id),
          );
          const positions = selected
            .map((column) => column.position)
            .sort((a, b) => a - b);
          selected.forEach((column, index) => {
            column.groupId = group.id;
            column.position = positions[index];
          });
        }
        await saveGroups(
          layout.map((group, position) => ({
            ...groups.find((item) => item.id === group.id),
            position,
          })),
        );
        await save(updates);
      },
    );
  }

  private groupName(
    groups: { id: string; name: string }[],
    name: string,
    id?: string,
  ) {
    const normalized = name.trim();
    if (!normalized || Array.from(normalized).length > 100)
      throw new TableColumnError('invalid');
    if (
      groups.some(
        (group) =>
          group.id !== id &&
          group.name.toLowerCase() === normalized.toLowerCase(),
      )
    )
      throw new TableColumnError('duplicate');
    return normalized;
  }

  async add(table: ColumnTable, input: AddTableColumn) {
    validateColor(input.color);
    const sourceKey = input.sourceKey ?? null;
    let sourceType: ColumnType | null = null;
    if (sourceKey !== null) {
      if (!['report', 'penalty', 'outreach', 'schedule'].includes(table))
        throw new TableColumnError('invalid');
      if (
        facilitySourceKeys.includes(
          sourceKey as (typeof facilitySourceKeys)[number],
        )
      )
        sourceType = 'TEXT';
      else {
        const source = (await this.store.manage('facility')).find(
          (column) => column.id === sourceKey && !column.builtin,
        );
        if (!source || !source.type) throw new TableColumnError('invalid');
        sourceType = source.type;
      }
    }
    return this.store.change(table, async ({ columns, groups, save }) => {
      if (
        isLockedSource(table, sourceKey) &&
        columns.some((column) => column.sourceKey === sourceKey)
      )
        throw new TableColumnError('duplicate');
      if (
        input.groupId != null &&
        !groups.some(({ id }) => id === input.groupId)
      )
        throw new TableColumnError('invalid');
      if (columns.filter((column) => !column.builtin).length >= 50) {
        throw new TableColumnError('invalid');
      }
      await save([
        {
          id: randomUUID(),
          builtin: false,
          sourceKey,
          color: input.color ?? null,
          groupId: input.groupId ?? null,
          role: null,
          linkedRole: null,
          label: uniqueLabel(columns, input.label),
          type: sourceType ?? input.type,
          required: sourceKey === null ? input.required : false,
          options:
            sourceKey === null
              ? normalizeOptions(input.type, input.options)
              : [],
          rules:
            sourceKey === null
              ? normalizeRules(input.type, input.rules ?? {})
              : {},
          hidden: false,
          locked: isLockedSource(table, sourceKey),
          fields: [],
          position: columns.at(-1).position + 1,
        },
      ]);
    });
  }

  colors(table: ColumnTable, color: 'auto' | null) {
    if (color !== 'auto' && color !== null)
      throw new TableColumnError('invalid');
    return this.store.change(table, async ({ columns, save }) => {
      await save(columns.map((column) => ({ ...column, color })));
    });
  }

  order(table: ColumnTable, ids: string[]) {
    return this.store.change(table, async ({ columns, save }) => {
      const positions = new Map(ids.map((id, index) => [id, index]));
      if (
        ids.length !== columns.length ||
        positions.size !== ids.length ||
        columns.some((column) => !positions.has(column.id))
      ) {
        throw new TableColumnError('invalid');
      }
      await save(
        columns.map((column) => ({
          ...column,
          position: positions.get(column.id),
        })),
      );
    });
  }

  update(table: ColumnTable, id: string, input: UpdateTableColumn) {
    validateColor(input.color);
    return this.store.change(
      table,
      async ({ columns, groups, save, usage, conflicts }) => {
        const column = columns.find((entry) => entry.id === id);
        if (!column) throw new TableColumnError('not-found');
        if (
          input.sourceKey !== undefined &&
          input.sourceKey !== (column.sourceKey ?? null)
        )
          throw new TableColumnError('invalid');

        if (
          input.groupId !== undefined &&
          input.groupId !== null &&
          !groups.some((group) => group.id === input.groupId)
        )
          throw new TableColumnError('invalid');
        const hidden = input.hidden ?? column.hidden;
        if (
          column.builtin &&
          ((column.locked && hidden) ||
            input.type !== undefined ||
            input.required !== undefined ||
            input.rules !== undefined ||
            input.options !== undefined)
        ) {
          throw new TableColumnError('builtin');
        }

        const label =
          input.label === undefined
            ? column.label
            : uniqueLabel(columns, input.label, id);
        if (column.builtin) {
          const rules =
            input.fields === undefined
              ? column.rules
              : updateBuiltinFields(table, id, column.rules, input.fields);
          const fields = builtinFields(table, id, rules);
          for (const field of fields) {
            const previous = column.fields.find(({ key }) => key === field.key);
            if (
              field.maxLength !== null &&
              (previous.maxLength === null ||
                field.maxLength < previous.maxLength)
            ) {
              const { outOfRange } = await conflicts({
                ...column,
                fields: [field],
              });
              if (outOfRange) {
                throw new TableColumnError('rows-out-of-range', field.label, [
                  String(outOfRange),
                ]);
              }
            }
          }
          await save([
            {
              ...column,
              label,
              hidden,
              rules,
              fields,
              color: input.color === undefined ? column.color : input.color,
            },
          ]);
          return;
        }
        if (input.fields !== undefined) throw new TableColumnError('invalid');
        if (column.sourceKey != null) {
          if (column.locked && hidden) throw new TableColumnError('builtin');
          await save([
            {
              ...column,
              label,
              hidden,
              color: input.color === undefined ? column.color : input.color,
              groupId:
                input.groupId === undefined ? column.groupId : input.groupId,
            },
          ]);
          return;
        }

        const type = input.type ?? column.type;
        const options =
          input.options !== undefined
            ? normalizeOptions(type, input.options, column.options)
            : hasOptions(type)
              ? normalizeOptions(type, column.options, column.options)
              : [];
        const removed = column.options.filter(
          (option) => !options.some((entry) => entry.id === option.id),
        );
        if (type !== column.type || removed.length) {
          const { usageCount, usedOptionIds } = await usage({
            ...column,
            options: removed,
          });
          if ((type !== column.type && usageCount) || usedOptionIds.length) {
            throw new TableColumnError('in-use');
          }
        }

        const updated = {
          ...column,
          color: input.color === undefined ? column.color : input.color,
          groupId: input.groupId === undefined ? column.groupId : input.groupId,
          label,
          hidden,
          type,
          options,
          rules: normalizeRules(
            type,
            input.rules ?? (type === column.type ? column.rules : {}),
          ),
          required: input.required ?? column.required,
        };
        if (!hidden && (column.hidden || input.rules !== undefined)) {
          const { duplicates, outOfRange } = await conflicts(updated);
          if (duplicates.length) {
            throw new TableColumnError('rows-duplicated', label, duplicates);
          }
          if (outOfRange) {
            throw new TableColumnError('rows-out-of-range', label, [
              String(outOfRange),
            ]);
          }
        }

        await save([updated]);
      },
    );
  }

  remove(table: ColumnTable, id: string) {
    return this.store.change(table, async ({ columns, usage, remove }) => {
      const column = columns.find((entry) => entry.id === id);
      if (!column) throw new TableColumnError('not-found');
      if (column.builtin || column.locked)
        throw new TableColumnError('builtin');
      if ((await usage({ ...column, options: [] })).usageCount) {
        throw new TableColumnError('in-use');
      }
      await remove(id);
    });
  }
}
