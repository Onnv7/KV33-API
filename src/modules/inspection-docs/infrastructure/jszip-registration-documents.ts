import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import JSZip from 'jszip';
import type { RegistrationDocuments } from '../application/inspection-docs-ports';
import { bundledFileNames, type TemplateKind } from '../domain/inspection-docs';
import {
  checkRegistrationTemplate,
  fillRegistrationDocument,
} from './registration-document';
import {
  editRegistrationTemplate,
  registrationTemplateOutline,
} from './registration-template-text';

export function bundledTemplatePath(kind: TemplateKind) {
  return resolve(
    process.cwd(),
    'assets',
    'inspection-docs',
    kind === 'thong_bao' ? 'thong-bao-mau.docx' : bundledFileNames[kind],
  );
}

export class JszipRegistrationDocuments implements RegistrationDocuments {
  bundled(kind: TemplateKind) {
    return readFile(bundledTemplatePath(kind));
  }

  check(file: Buffer) {
    return checkRegistrationTemplate(file);
  }

  fill = fillRegistrationDocument;

  outline = registrationTemplateOutline;

  editText = editRegistrationTemplate;

  archive(files: { name: string; file: Buffer }[]) {
    const zip = new JSZip();
    for (const { name, file } of files) zip.file(name, file);
    return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  }
}
