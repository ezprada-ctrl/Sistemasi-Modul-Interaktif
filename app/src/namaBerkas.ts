/* Nama berkas unduhan. SELALU diawali judul modul yang dibaca penyusun, bukan
   slug: slug berisi nama akun + kode acak ("endyram_tp-kb3-mt2qvq2x-18") yang
   tidak berarti apa-apa di folder Download. */

// Buang karakter yang ditolak Windows/macOS, rapikan spasi, batasi panjang.
function judulAman(judul: string, maks = 80): string {
  const bersih = judul
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ').trim();
  // Array.from: jangan memotong emoji di tengah.
  return Array.from(bersih).slice(0, maks).join('').replace(/^[. ]+|[. ]+$/g, '');
}

/** "TP KB3", "Paket untuk AI", "md" -> "TP KB3 - Paket untuk AI.md" */
export function namaBerkas(judul: string | null | undefined, jenis: string, ext: string): string {
  return `${judulAman(judul || '') || 'Modul'}${jenis ? ' - ' + jenis : ''}.${ext}`;
}

/** Untuk berkas yang diunggah ke LMS (HTML, SCORM): tanpa spasi & simbol,
    karena sebagian LMS menolaknya. "TP KB3" -> "TP-KB3-SCORM.zip" */
export function namaBerkasLms(judul: string | null | undefined, jenis: string, ext: string): string {
  const j = (judul || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-').slice(0, 80).replace(/^-+|-+$/g, '') || 'Modul';
  return `${j}${jenis ? '-' + jenis : ''}.${ext}`;
}

/** Unduhan yang bisa memuat banyak modul: pakai judulnya kalau isinya cuma
    satu modul, selain itu "Semua Modul". */
export function judulGabungan(judul: (string | null | undefined)[]): string {
  const unik = new Set(judul.map(j => (j || '').trim()));
  const [satu] = unik;
  return unik.size === 1 && satu ? satu : 'Semua Modul';
}
