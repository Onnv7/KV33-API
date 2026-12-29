import type { IndustryStore } from './industry-port';
import { IndustryService } from './industry-service';
const store = {
  fields: jest.fn(),
  field: jest.fn(),
  statistics: jest.fn(),
  save: jest.fn(),
  managedFields: jest.fn(),
  managedIndustries: jest.fn(),
  addField: jest.fn(),
  updateField: jest.fn(),
  removeField: jest.fn(),
  addIndustry: jest.fn(),
  updateIndustry: jest.fn(),
  removeIndustry: jest.fn(),
} satisfies Record<keyof IndustryStore, jest.Mock>;
const service = new IndustryService(store);
beforeEach(() => jest.clearAllMocks());
it('returns an empty list for unknown codes but rejects unknown update targets', async () => {
  await expect(service.getIndustryByFieldCode('x')).resolves.toEqual({
    industryList: [],
  });
  await expect(
    service.updateIndustryList('x', { name: 'New', industryList: [] }),
  ).rejects.toMatchObject({ reason: 'missing' });
  expect(store.save).not.toHaveBeenCalled();
});
it('projects only public field and industry properties', async () => {
  const field = { id: 'f', name: 'Field', code: 'F' };
  const industry = { id: 'i', name: 'Industry', code: 'I' };
  store.fields.mockResolvedValue([
    {
      ...field,
      isDeleted: false,
      industryList: [{ ...industry, isDeleted: false }],
    },
  ]);
  await expect(service.getIndustries()).resolves.toEqual([
    { field, industries: [industry] },
  ]);
});
it('trims codes and names before adding', async () => {
  await service.addIndustry({
    code: ' NG01 ',
    name: '  Ngành   mới ',
    fieldId: 'f',
  });
  expect(store.addIndustry).toHaveBeenCalledWith({
    code: 'NG01',
    name: 'Ngành mới',
    fieldId: 'f',
  });
});
it.each([
  ['field', () => service.addField({ code: 'LV001', name: 'Lĩnh vực' })],
  ['field', () => service.addField({ code: 'LV1', name: ' ' })],
  [
    'industry',
    () => service.addIndustry({ code: 'NG00001X', name: 'N', fieldId: 'f' }),
  ],
  [
    'industry',
    () => service.addIndustry({ code: 'N G', name: 'N', fieldId: 'f' }),
  ],
  ['field', () => service.updateField('f', {})],
])('rejects an invalid %s draft', async (_, call) => {
  await expect(call()).rejects.toMatchObject({ reason: 'invalid' });
  expect(store.addField).not.toHaveBeenCalled();
  expect(store.addIndustry).not.toHaveBeenCalled();
  expect(store.updateField).not.toHaveBeenCalled();
});
