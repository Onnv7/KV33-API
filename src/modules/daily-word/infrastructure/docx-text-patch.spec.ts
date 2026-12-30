import type { TextEdit } from '../domain/daily-word';
import {
  applyTextEdits,
  paragraphText,
  patchParagraph,
} from './docx-text-patch';
import { parseXml, xmlOf, type XmlElement } from './word-xml';

const bold = '<w:rPr><w:b/></w:rPr>';
const run = (text: string, properties = '') =>
  `<w:r>${properties}<w:t${/^\s|\s$/.test(text) ? ' xml:space="preserve"' : ''}>${text}</w:t></w:r>`;
const paragraph = (...runs: string[]) =>
  `<w:p><w:pPr><w:jc w:val="center"/></w:pPr>${runs.join('')}</w:p>`;
const cell = (...paragraphs: string[]) => `<w:tc>${paragraphs.join('')}</w:tc>`;
const document = (...blocks: string[]) =>
  parseXml(`<w:document><w:body>${blocks.join('')}</w:body></w:document>`);

function firstParagraph(xml: string) {
  return parseXml(xml).children[0] as XmlElement;
}

function patched(xml: string, next: string) {
  const node = firstParagraph(xml);
  patchParagraph(node, next);
  return xmlOf(node);
}

describe('paragraphText', () => {
  it('joins text runs and rejects breaks or paragraphs without text', () => {
    expect(
      paragraphText(firstParagraph(paragraph(run('Báo '), run('cáo', bold)))),
    ).toBe('Báo cáo');
    expect(
      paragraphText(
        firstParagraph(
          '<w:p><w:r><w:t>A</w:t><w:tab/><w:t>B</w:t></w:r></w:p>',
        ),
      ),
    ).toBeNull();
    expect(
      paragraphText(firstParagraph('<w:p><w:r><w:br/></w:r></w:p>')),
    ).toBeNull();
    expect(
      paragraphText(firstParagraph('<w:p><w:r><w:drawing/></w:r></w:p>')),
    ).toBeNull();
  });
});

describe('patchParagraph', () => {
  const report = paragraph(
    run('Báo cáo '),
    run('ngày', bold),
    run(' {{ngay}}'),
  );

  it('replaces only the edited span and keeps bold on the untouched run', () => {
    expect(patched(report, 'Báo cáo ngày {{ngay_bao_cao}}')).toBe(
      paragraph(run('Báo cáo '), run('ngày', bold), run(' {{ngay_bao_cao}}')),
    );
    expect(patched(report, 'Bản báo cáo ngày {{ngay}}')).toBe(
      paragraph(run('Bản báo cáo '), run('ngày', bold), run(' {{ngay}}')),
    );
  });

  it('gives inserted text the formatting of the run before it', () => {
    expect(patched(report, 'Báo cáo ngày, {{ngay}}')).toBe(
      paragraph(run('Báo cáo '), run('ngày,', bold), run(' {{ngay}}')),
    );
    expect(patched(report, 'Báo cáo ngày mai {{ngay}}')).toBe(
      paragraph(run('Báo cáo '), run('ngày', bold), run(' mai {{ngay}}')),
    );
  });

  it('inserts at the start into the first run and at the end into the last run', () => {
    expect(patched(report, 'Mẫu: Báo cáo ngày {{ngay}}')).toBe(
      paragraph(run('Mẫu: Báo cáo '), run('ngày', bold), run(' {{ngay}}')),
    );
    expect(patched(report, 'Báo cáo ngày {{ngay}}.')).toBe(
      paragraph(run('Báo cáo '), run('ngày', bold), run(' {{ngay}}.')),
    );
  });

  it('replaces plain text inside one run', () => {
    expect(
      patched(paragraph(run('Tổng số cơ sở')), 'Tổng số cơ sở kiểm tra'),
    ).toBe(paragraph(run('Tổng số cơ sở kiểm tra')));
  });

  it('removes a whole key split over runs and drops emptied text nodes', () => {
    const split = paragraph(run('Số lượt: '), run('{{lu'), run('ot}}', bold));
    expect(patched(split, 'Số lượt: ')).toBe(
      paragraph(run('Số lượt: '), '<w:r></w:r>', `<w:r>${bold}</w:r>`),
    );
  });

  it('marks touched text with surrounding spaces as preserved', () => {
    expect(patched(paragraph(run('A'), run('B', bold)), 'A ')).toBe(
      paragraph(
        '<w:r><w:t xml:space="preserve">A </w:t></w:r>',
        `<w:r>${bold}</w:r>`,
      ),
    );
  });

  it('keeps Vietnamese diacritics in NFC and escapes markup', () => {
    const next = 'Phường Đông Hưng Thuận & <KV33>';
    const xml = patched(paragraph(run('Phường')), next);
    expect(xml).toBe(
      paragraph(run('Phường Đông Hưng Thuận &amp; &lt;KV33&gt;')),
    );
    expect(xml.normalize('NFC')).toBe(xml);
  });

  it('leaves untouched runs, bookmarks and fields byte-identical', () => {
    const untouched =
      '<w:bookmarkStart w:id="0" w:name="a"/>' +
      '<w:r w:rsidR="00AB"><w:rPr><w:i/><w:sz w:val="28"/></w:rPr><w:t>Ngày &#272;ầu</w:t></w:r>' +
      '<w:bookmarkEnd w:id="0"/>' +
      '<w:r><w:fldChar w:fldCharType="begin"/></w:r>';
    const xml = paragraph(untouched, run(' cũ'));
    expect(patched(xml, 'Ngày Đầu mới')).toBe(
      paragraph(untouched, run(' mới')),
    );
  });
});

describe('applyTextEdits', () => {
  const xml = () =>
    document(
      paragraph(run('Báo cáo')),
      '<w:bookmarkStart w:id="1"/>',
      `<w:tbl><w:tr>${cell(paragraph(run('Dòng một')), paragraph(run('Dòng hai')))}${cell(paragraph(run('[BANG: kiem_tra]')))}</w:tr></w:tbl>`,
      '<w:p><w:r><w:t>A</w:t><w:tab/><w:t>B</w:t></w:r></w:p>',
      '<w:p><w:r><w:drawing/></w:r></w:p>',
    );
  const apply = (target: XmlElement, ...edits: TextEdit[]) =>
    applyTextEdits(target, edits);

  it('edits paragraphs and cells addressed by body element index', () => {
    const target = xml();
    apply(
      target,
      {
        path: { kind: 'paragraph', body: 0 },
        expected: 'Báo cáo',
        text: 'Báo cáo ngày',
      },
      {
        path: { kind: 'cell', body: 2, row: 0, cell: 0 },
        expected: 'Dòng một\nDòng hai',
        text: 'Dòng một\nDòng 2',
      },
      {
        path: { kind: 'cell', body: 2, row: 0, cell: 1 },
        expected: '[BANG: kiem_tra]',
        text: '[BANG: tuyen_truyen]',
      },
    );
    const output = xmlOf(target);
    expect(output).toContain(run('Báo cáo ngày'));
    expect(output).toContain(run('Dòng một') + '</w:p>');
    expect(output).toContain(run('Dòng 2'));
    expect(output).toContain(run('[BANG: tuyen_truyen]'));
  });

  it('rejects stale expected text and unknown paths', () => {
    expect(() =>
      apply(xml(), {
        path: { kind: 'paragraph', body: 0 },
        expected: 'Báo cáo cũ',
        text: 'Mới',
      }),
    ).toThrow('Mẫu đã thay đổi, tải lại trang.');
    expect(() =>
      apply(xml(), {
        path: { kind: 'paragraph', body: 1 },
        expected: '',
        text: 'Mới',
      }),
    ).toThrow('Mẫu đã thay đổi, tải lại trang.');
    expect(() =>
      apply(xml(), {
        path: { kind: 'cell', body: 2, row: 1, cell: 0 },
        expected: '',
        text: 'Mới',
      }),
    ).toThrow('Mẫu đã thay đổi, tải lại trang.');
  });

  it('rejects a changed line count in a cell', () => {
    expect(() =>
      apply(xml(), {
        path: { kind: 'cell', body: 2, row: 0, cell: 0 },
        expected: 'Dòng một\nDòng hai',
        text: 'Dòng một\nDòng hai\nDòng ba',
      }),
    ).toThrow('Không thêm hoặc bớt dòng trong ô; hãy sửa trong Word.');
  });

  it('rejects new lines in a paragraph, breaks and paragraphs without text', () => {
    expect(() =>
      apply(xml(), {
        path: { kind: 'paragraph', body: 0 },
        expected: 'Báo cáo',
        text: 'Báo\ncáo',
      }),
    ).toThrow('Không thêm dòng mới trong đoạn văn; hãy sửa trong Word.');
    expect(() =>
      apply(xml(), {
        path: { kind: 'paragraph', body: 3 },
        expected: 'AB',
        text: 'A B',
      }),
    ).toThrow(
      'Đoạn có tab hoặc ngắt dòng nên không sửa được ở đây; hãy sửa trong Word.',
    );
    expect(() =>
      apply(xml(), {
        path: { kind: 'paragraph', body: 4 },
        expected: '',
        text: 'Hình',
      }),
    ).toThrow(
      'Đoạn không có chữ để sửa (chỉ có hình hoặc trường); hãy sửa trong Word.',
    );
  });

  it('ignores unchanged edits and rejects the same spot twice', () => {
    const target = xml();
    const before = xmlOf(target);
    const edit: TextEdit = {
      path: { kind: 'paragraph', body: 3 },
      expected: 'AB',
      text: 'AB',
    };
    apply(target, edit);
    expect(xmlOf(target)).toBe(before);
    expect(() => apply(target, edit, edit)).toThrow(
      'Mỗi chỗ chỉ được sửa một lần.',
    );
  });
});
