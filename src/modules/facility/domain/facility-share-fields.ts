import { FacilityRecordStatus } from '../../../shared/domain/enums';
import { fullName } from '../../../shared/domain/last-update';
import { customValueText } from '../../table-column/domain/custom-value-text';
import type {
  CustomValues,
  TableColumn,
} from '../../table-column/domain/table-column';

export type SharedFacility = {
  name: string;
  pc07RecordCode?: string | null;
  commandCenter?: { code?: string | null } | null;
  streetName?: string | null;
  neighborhood?: string | null;
  ward?: string | null;
  industry?: { name: string; field?: { name: string } | null } | null;
  managementHistoryList: {
    batch: { id: string };
    facilityRecordStatus: FacilityRecordStatus;
    account: { profile?: { firstName: string; lastName: string } } | null;
  }[];
  customValues?: CustomValues | null;
};

const statusLabels = {
  [FacilityRecordStatus.ACTIVE]: 'Đang hiệu lực',
  [FacilityRecordStatus.ENDED]: 'Đã kết thúc',
  [FacilityRecordStatus.NEW]: 'Mới',
};

const empty = '—';

export function facilityShareFields(
  columns: TableColumn[],
  facility: SharedFacility,
  batchId: string,
) {
  const history = facility.managementHistoryList.find(
    ({ batch }) => batch?.id === batchId,
  );
  const { pc07RecordCode, commandCenter, streetName, neighborhood, ward } =
    facility;
  const commandCode = commandCenter?.code;
  const builtin: Record<string, string | null | undefined> = {
    name: facility.name,
    facilityRecordStatus:
      (history && statusLabels[history.facilityRecordStatus]) ||
      'Không xác định',
    facilityCodes:
      pc07RecordCode || commandCode
        ? `${pc07RecordCode || empty} / ${commandCode || empty}`
        : empty,
    address: [streetName, neighborhood, ward].filter(Boolean).join(', '),
    industry: facility.industry?.name,
    managementOfficer: fullName(history?.account),
    field: facility.industry?.field?.name,
  };

  const fields = columns.map((column) => ({
    label: column.label,
    value:
      (column.builtin
        ? builtin[column.id]
        : customValueText(column, facility.customValues?.[column.id])) || empty,
  }));
  if (!columns.some(({ builtin, id }) => builtin && id === 'field')) {
    fields.push({ label: 'Lĩnh vực', value: builtin.field || empty });
  }
  return fields;
}
