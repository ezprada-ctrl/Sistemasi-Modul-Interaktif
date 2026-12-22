/* Pemeriksa "Paket untuk AI": `npm run cek-paket` (atau `-- berkas-mentah.csv`).
 *
 * Angka jadi di Paket dihitung paketHitung.ts, sedangkan skrip yang ditanam di
 * berkas yang sama dihitung Python. Kalau keduanya beda, AI yang satu dan AI
 * yang lain melaporkan angka berbeda untuk modul yang sama. Pemeriksaan ini
 * menyusun Paket sungguhan, menjalankan potongan pembukanya persis seperti yang
 * dilakukan AI, lalu membandingkan kedua hasilnya.
 *
 * Butuh python3 + pandas, jadi TIDAK ikut `npm run build`.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const AKAR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const vite = await createServer({ root: AKAR, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { susunPaketAI, PEMBUKA_SKRIP } = await vite.ssrLoadModule('/src/paketAI.ts');
const { hitung, tulisHitungan, buatSamaran, idBaris } = await vite.ssrLoadModule('/src/paketHitung.ts');

function bacaCsv(teks) {
  const baris = []; let r = [], s = '', q = false;
  for (let i = 0; i < teks.length; i++) {
    const c = teks[i];
    if (q) { if (c === '"') { if (teks[i + 1] === '"') { s += '"'; i++; } else q = false; } else s += c; }
    else if (c === '"') q = true;
    else if (c === ',') { r.push(s); s = ''; }
    else if (c === '\n') { r.push(s.replace(/\r$/, '')); baris.push(r); r = []; s = ''; }
    else s += c;
  }
  if (s || r.length) { r.push(s); baris.push(r); }
  const [kepala, ...isi] = baris;
  return isi.map(x => Object.fromEntries(kepala.map((k, i) => [k.replace(/^\uFEFF/, ''), x[i] ?? ''])));
}
const keCsv = rows => [Object.keys(rows[0]), ...rows.map(r => Object.values(r).map(v => typeof v === 'object' && v ? JSON.stringify(v) : v ?? ''))]
  .map(r => r.map(v => '"' + String(v).replace(/"/g, '""') + '"').join(',')).join('\r\n');

let beda = 0, cocok = 0;
const cek = (nama, a, b) => {
  const sama = typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-6 : JSON.stringify(a) === JSON.stringify(b);
  if (sama) cocok++; else { beda++; console.error(`  ✗ ${nama}: aplikasi ${JSON.stringify(a)} | skrip ${JSON.stringify(b)}`); }
};

function periksa(judul, mentah, samar) {
  console.log(judul);
  const h = hitung(mentah);
  const md = susunPaketAI({
    judul, slug: 'uji', diunduh: '-', sesiCsv: '', slideCsv: '', videoCsv: '', htmlCsv: '', catatanCsv: '', refleksiCsv: '', nilaiCsv: '',
    mentahCsv: keCsv(mentah), hitungan: tulisHitungan(h, [], []), disamarkan: !!samar, jumlahSesi: 0, jumlahPeserta: 0, terpotong: false,
  });
  const dir = mkdtempSync(join(tmpdir(), 'paket-'));
  writeFileSync(join(dir, 'paket.md'), md);
  // Diambil dari berkasnya, bukan dari konstanta: yang dijalankan AI adalah isi berkas.
  const pembuka = md.split('## Lampiran 1.')[1].split('```python\n')[1].split('\n```')[0];
  if (pembuka !== PEMBUKA_SKRIP) { beda++; console.error('  ✗ potongan pembuka terpotong di dalam berkas'); }
  writeFileSync(join(dir, 'buka.py'), pembuka);
  const keluar = execFileSync('python3', ['buka.py'], { cwd: dir, encoding: 'utf8' });
  const jalan = /Rincian lengkap: (.+)/.exec(keluar)?.[1];
  const m = JSON.parse(readFileSync(jalan, 'utf8'));

  cek('peserta', h.kohort.peserta, m.kohort.peserta);
  cek('sesi', h.kohort.sesi, m.kohort.sesi);
  cek('satu sesi', h.kohort.satuSesi, m.kohort.satu_sesi);
  cek('kembar', h.kebersihan.kembar, m.kebersihan.kembar_dibuang);
  cek('akun uji', h.akunUji.length, m.akun_dikeluarkan.length);
  cek('kandidat', h.kandidat.length, m.kandidat_akun_uji_belum_dikeluarkan.length);
  cek('versi final', h.versi.status.startsWith('diterapkan'), m.versi_final.status === 'diterapkan');
  cek('sampai akhir', h.sampaiAkhir, m.jalur.sampai_akhir_total[0]);
  cek('semua layar', h.semuaLayar, m.jalur.membuka_semua_layar);
  cek('urutan layar', h.layar.map(l => l.kunci), m.jalur.urutan);
  h.layar.forEach((l, i) => {
    const s = m.jalur.tabel[i];
    cek(`${l.kunci} peserta`, l.peserta, s.peserta_membuka);
    cek(`${l.kunci} berhenti`, l.berhenti, s.berhenti_di_sini);
    cek(`${l.kunci} median`, l.median, s.median_detik);
    cek(`${l.kunci} <=5`, l.le5 / l.peserta, s.persen_le5);
    cek(`${l.kunci} <=10`, l.le10 / l.peserta, s.persen_le10);
  });
  cek('video', h.video.map(v => [v.blok, v.terpapar, v.mulai, v.p100, v.lompat, v.dipercepat, v.bersih]),
    (m.video || []).map(v => [v.blok, v.terpapar, v.mulai, v.p100, v.lompat, v.dipercepat, v.bersih_100]));
  const u = a => [...a].map(String).sort();
  cek('butir', u(h.butir.map(x => [x.slide, x.terpapar, x.membuka])), u((m.interaksi || []).map(x => [x.slide, x.terpapar, x.membuka])));
  cek('KC', u(h.kc.map(x => [x.blok, x.soal, x.peserta, x.benar, x.ulang])),
    u((m.kc?.tabel || []).map(x => [x.blok, x.soal, x.peserta, x.benar_percobaan_pertama, x.lebih_dari_1_percobaan])));
  cek('kuis', h.kuis.map(x => [x.section, x.menjawab, x.submit, x.lulusPertama, x.lulusAkhir, x.medianPertama]),
    (m.kuis_section || []).map(x => [x.section, x.mulai_menjawab, x.submit, x.lulus_percobaan_pertama, x.lulus_akhir, x.median_persen_pertama]));
  cek('soal kuis', u(h.soalKuis.map(x => [x.section, x.soal, x.peserta, (x.benar / x.peserta).toFixed(6), x.tanda])),
    u((m.kuis_butir_percobaan_pertama?.tabel || []).map(x => [x.section, x.soal, x.peserta, x.proporsi_benar.toFixed(6), x.tandai_sulit ? 'sulit' : x.tandai_mudah ? 'mudah' : ''])));
  const w = m.peringatan_baca_cepat;
  cek('peringatan', [h.peringatan.kejadian, h.peringatan.peserta, h.peringatan.yakin, h.peringatan.kembali], w ? [w.kejadian, w.peserta, w.yakin, w.kembali] : [0, 0, 0, 0]);
  const A = m.articulate;
  cek('articulate', [h.articulate.blok, h.articulate.selesai, h.articulate.aktif], A ? [A.blok.length, A.peserta_selesai_semua_blok, A.aktif?.peserta || 0] : [0, 0, 0]);
  if (A?.aktif) { cek('articulate menit', h.articulate.medianMenit, A.aktif.median_menit_aktif); cek('articulate objek', h.articulate.medianObjek, A.aktif.median_objek_unik); }
  cek('refleksi', h.refleksi.map(r => [r.blok, r.pengirim]), (m.refleksi || []).map(r => [r.blok, r.peserta_mengirim]));
  cek('catatan', [h.catatan.hidup, h.catatan.peserta], m.kokreasi ? [m.kokreasi.catatan_hidup, m.kokreasi.peserta] : [0, 0]);
  cek('tangga', h.tangga.map(x => x[1]), m.tangga.langkah.filter(x => !x[0].startsWith('   ')).map(x => x[1]));
  cek('median sesi', h.waktu.medianSesi, m.teknis.median_menit);
  if (m.teknis.ditinggal) cek('ditinggal', h.waktu.medianDitinggal, m.teknis.ditinggal.median_menit);
  return { h, md };
}

const berkas = process.argv.slice(2);
if (!berkas.length) {
  const dir = mkdtempSync(join(tmpdir(), 'sintetis-'));
  for (const seed of ['11', '23']) {
    const f = join(dir, `s${seed}.csv`);
    execFileSync('python3', [join(AKAR, 'scripts/data-sintetis.py'), f, join(dir, 'kunci.json')], { env: { ...process.env, SEED: seed, NPES: '60' } });
    berkas.push(f);
  }
}
for (const f of berkas) {
  const mentah = bacaCsv(readFileSync(f, 'utf8')).map(r => {
    const x = { ...r, learner_id: r.learner_id.replace(/^="?|"$/g, ''), payload: JSON.parse(r.payload) };
    return { ...x, learner_id: idBaris(x) };
  });
  const a = periksa(f, mentah, false);
  const s = buatSamaran(mentah);
  const b = periksa(f + ' (disamarkan)', mentah.map(s.baris), true);
  cek('samaran tidak mengubah hitungan', { ...b.h, akunUji: b.h.akunUji.length, kandidat: b.h.kandidat.length, sesiDipakai: 0 }, { ...a.h, akunUji: a.h.akunUji.length, kandidat: a.h.kandidat.length, sesiDipakai: 0 });
  const bocor = s.kunci.filter(k => b.md.includes(k.nip));
  cek('NIP asli bocor di berkas samaran', bocor.map(k => k.nip), []);
  cek('nama tetap asli', mentah.map(s.baris).map(r => r.learner_name), mentah.map(r => r.learner_name));
}
await vite.close();
console.log(`${cocok} cocok, ${beda} beda`);
process.exit(beda ? 1 : 0);
