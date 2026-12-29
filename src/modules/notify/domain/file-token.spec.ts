import { createFileToken, readFileToken } from './file-token';

const start = new Date('2026-12-29T12:00:00Z');

it('accepts a signed file token until exactly 24 hours have elapsed', () => {
  const token = createFileToken('report.docx', 'file-secret', start);
  expect(readFileToken(token, 'file-secret', start)).toBe('report.docx');
  expect(
    readFileToken(token, 'file-secret', new Date('2026-12-30T11:59:59Z')),
  ).toBe('report.docx');
  expect(
    readFileToken(token, 'file-secret', new Date('2026-12-30T12:00:00Z')),
  ).toBeNull();
});

it('rejects tampering, malformed tokens and signatures under another secret', () => {
  const token = createFileToken('report.docx', 'file-secret', start);
  expect(readFileToken(token, 'wrong-secret', start)).toBeNull();
  const signature = token.split('.')[1];
  expect(
    readFileToken('dGFtcGVyZWQ.' + signature, 'file-secret', start),
  ).toBeNull();
  expect(readFileToken(token + '.', 'file-secret', start)).toBeNull();
  expect(readFileToken('invalid', 'file-secret', start)).toBeNull();
});
