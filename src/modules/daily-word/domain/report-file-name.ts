import { isReportDate } from './calendar';
import { DailyWordError } from './daily-word';

export function outputFileName(outputName: string, date: string) {
  const [year, month, day] = date.split('-');
  const values = { dd: day, MM: month, yyyy: year };
  return (
    outputName.replace(
      /\{(dd|MM|yyyy)\}/g,
      (_, token: keyof typeof values) => values[token],
    ) + '.docx'
  );
}

export function isSafeFileName(value: string) {
  return (
    value.trim() === value &&
    value.length > 0 &&
    !/[<>:"/\\|?*]/.test(value) &&
    !Array.from(value).some((char) => char.charCodeAt(0) < 32) &&
    !/[. ]$/.test(value)
  );
}

export function makeReportId(outputName: string, date: string) {
  const fileName = outputFileName(outputName, date);
  const id = `${date}__${fileName}`;
  if (!isSafeFileName(fileName) || Buffer.byteLength(id) > 240) {
    throw new DailyWordError('Tên tệp báo cáo không hợp lệ.');
  }
  return { id, fileName, reportDate: date };
}

export function reportDateOf(id: string) {
  const date = id.slice(0, 10);
  if (
    isReportDate(date) &&
    id.slice(10, 12) === '__' &&
    id.length > 17 &&
    id.endsWith('.docx') &&
    isSafeFileName(id) &&
    Buffer.byteLength(id) <= 240
  )
    return date;
  throw new DailyWordError('Không tìm thấy tệp báo cáo Word.', 'not-found');
}
