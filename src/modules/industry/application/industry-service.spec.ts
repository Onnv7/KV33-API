import { IndustryService } from './industry-service';
const store = {
  fields: jest.fn(),
  field: jest.fn(),
  statistics: jest.fn(),
  save: jest.fn(),
};
const service = new IndustryService(store);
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
