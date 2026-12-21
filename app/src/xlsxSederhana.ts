/* Berkas Excel (.xlsx) sederhana: satu lembar, baris pertama tebal.

   Kenapa bukan CSV: CSV dibaca Excel memakai pemisah daftar dari pengaturan
   wilayahnya. Excel berformat Indonesia memakai titik koma, jadi CSV berpemisah
   koma masuk ke SATU kolom (diuji 2026-12-21 di Excel kantor). Penanda "sep=,"
   memang memperbaiki kolomnya, tapi mematikan pembacaan UTF-8: huruf beraksen
   jadi rusak. Berkas .xlsx tidak punya masalah itu di pengaturan mana pun, dan
   teks (mis. NIP 18 digit atau yang diawali nol) tetap teks, bukan angka.

   Format .xlsx = zip berisi beberapa berkas XML. Zip-nya dibuat dengan
   @zip.js/zip.js yang sudah dipakai untuk ekspor SCORM. */
import { BlobWriter, TextReader, ZipWriter } from '@zip.js/zip.js';

export type Sel = string | number | null | undefined;

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    // karakter kontrol tidak sah di XML
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
}

function namaKolom(i: number): string {
  let s = '';
  for (i += 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s;
}

/** baris[0] = judul kolom. Angka ditulis sebagai angka, selain itu teks. */
export async function buatXlsx(baris: Sel[][], namaLembar = 'Data'): Promise<Blob> {
  const lebar = (baris[0] || []).map((_, c) =>
    Math.min(60, Math.max(8, ...baris.map(r => String(r[c] ?? '').length + 2))));
  const sheetRows = baris.map((r, ri) => {
    const sel = r.map((v, ci) => {
      const ref = `${namaKolom(ci)}${ri + 1}`;
      const gaya = ri === 0 ? ' s="1"' : '';
      if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"${gaya}><v>${v}</v></c>`;
      if (v === null || v === undefined || v === '') return `<c r="${ref}"${gaya}/>`;
      return `<c r="${ref}" t="inlineStr"${gaya}><is><t xml:space="preserve">${esc(String(v))}</t></is></c>`;
    }).join('');
    return `<row r="${ri + 1}">${sel}</row>`;
  }).join('');

  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${lebar.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>
<sheetData>${sheetRows}</sheetData>
</worksheet>`;

  const berkas: Record<string, string> = {
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`,
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="${esc(namaLembar.slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets>
</workbook>`,
    'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
    'xl/styles.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border/></borders>
<cellStyleXfs count="1"><xf/></cellStyleXfs>
<cellXfs count="2"><xf fontId="0"/><xf fontId="1" applyFont="1"/></cellXfs>
</styleSheet>`,
    'xl/worksheets/sheet1.xml': sheet,
  };

  const zip = new ZipWriter(new BlobWriter('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));
  for (const [nama, isi] of Object.entries(berkas)) await zip.add(nama, new TextReader(isi));
  return zip.close();
}

