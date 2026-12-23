/* Excel rapi satu modul (tombol "Excel rapi" di Command Center).

   Lembar per peserta: satu baris per orang. Lembar "Kondisi ...": satu baris per
   halaman / konten / soal, dan angkanya memakai hitung() yang sama dengan Paket
   untuk AI supaya Excel dan MD tidak pernah berbeda. Judul kolom selalu di baris
   pertama, supaya AI membacanya langsung sebagai tabel.

   Yang ditampilkan HANYA yang ada rekamannya: kolom dan lembar tanpa satu pun
   isi dibuang, lalu disebut ringkas di Fitur Modul dan Arti Kolom.

   Tiga hal yang HARUS dibedakan: angka 0, "Belum ...", dan "Tidak direkam".
   Peserta tidak boleh terlihat malas karena modulnya belum merekam. */
import { bersihkan, gabungTontonan, kelompok, median, menitTerlompat, terbanyak, urutLayar, type Hitungan } from './paketHitung';
import { polos, type PetaModul, type SoalPeta } from './petaModul';
import { waktuExcel, type JenisKolom, type XlsxSheet } from './xlsx';

type Baris = Record<string, any>;
type Sel = string | number;
interface Kolom<T> { nama: string; arti: string; hitung: string; isi: (x: T) => Sel; jenis?: JenisKolom; lebar?: number; sejenis?: string; grup?: string;
  /** Angka 0 di semua baris tetap ditampilkan (0-nya bermakna). */
  nolPenting?: boolean }

const BLM = 'Belum dikerjakan', BUKA = 'Belum dibuka', TDK = 'Tidak direkam', TANPA = 'Tidak diketahui';
/* Isi yang bukan rekaman. Kolom yang seluruhnya begini tidak ditampilkan. */
const KOSONG = new Set([BLM, BUKA, TDK, TANPA, '', '-', 'Belum selesai', 'Belum tuntas', 'Belum ada skor', 'Belum ada yang menjawab', 'Belum ditandai penyusun', 'Tidak ada', 'Tidak ada di modul ini',
  'Tidak ada di halaman ini', 'Tidak ada laporan selesai', 'Tidak ada yang sama', 'Tidak dapat dihitung', 'Tidak diisi', 'Tidak ikut dihitung', 'Tidak menulis catatan', 'Tidak pernah ditegur',
  'Halaman penjelas belum ditandai', 'Jumlah elemen tidak diketahui', 'Teks soal tidak tersedia', '0 dari 0']);
const menit = (ms: number) => Math.round(ms / 6000) / 10;
const satu = (x: number) => Math.round(x * 10) / 10;
const potong = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const ada = <T,>(x: T | null | undefined): x is T => x !== null && x !== undefined;
const urutKunci = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });
const huruf = (i: unknown) => (typeof i === 'number' ? String.fromCharCode(65 + i) : '?');
const jumlah = <T,>(a: T[], f: (x: T) => number) => a.reduce((n, x) => n + f(x), 0);

/* Alasan dari server ditulis untuk penyelenggara; di sini nadanya dinetralkan
   karena berkasnya beredar. Indikasi, bukan vonis. */
const netral = (t: string) => t.replace(/Modul menegur peserta (\d+) kali karena terindikasi AI/, 'Modul memunculkan teguran $1 kali')
  .replace('Kursor "melompat" langsung ke tombol tanpa digerakkan', 'Kursor berpindah ke tombol tanpa gerakan yang terbaca')
  .replace('Tombol mouse ditekan-lepas secepat kilat (< 15 ms)', 'Tombol mouse ditekan sangat singkat').replace('irama ketikan tidak wajar', 'irama ketikan belum sesuai');

function perangkat(p: Baris): string[] {
  const u = String(p.ua || '');
  if (!u) return [TDK, TDK, TDK];
  return [p.touch ? 'HP/tablet' : 'Laptop/PC',
    /Edg\//.test(u) ? 'Edge' : /Firefox\//.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : 'Lainnya',
    /Android/.test(u) ? 'Android' : /iPhone|iPad/.test(u) ? 'iOS' : /Mac OS/.test(u) ? 'macOS' : /Windows/.test(u) ? 'Windows' : 'Lainnya'];
}

export interface SoalHasil {
  jenis: 'Kuis' | 'Latihan'; kunci: string; section: string; nomor: number; peta: SoalPeta | undefined;
  slide: number | null; menjawab: number; benar: number; pilihan: Map<number, number>;
  pertama: Map<string, boolean>;
}

/** Hasil tiap soal dari jawaban PERTAMA, aturannya sama dengan hitung(). */
function hasilSoal(d: Baris[], peta: PetaModul | null): SoalHasil[] {
  const kirim = new Map<string, number>();
  for (const r of d) if (r.jenis === 'quiz_submit') { const k = `${r.id}~${r.p.section}`; if (!kirim.has(k)) kirim.set(k, r.t); }
  const hasil = (jenis: 'Kuis' | 'Latihan', rows: Baris[], isi: Map<string, SoalPeta> | undefined, kunci: (r: Baris) => string) => {
    const g = kelompok(rows, kunci);
    return [...new Set([...(isi?.keys() || []), ...g.keys()])].sort(urutKunci).map(k => {
      const per = [...kelompok(g.get(k) || [], r => r.id)].map(([id, x]) => [id, x[0].p] as const);
      const pilihan = new Map<number, number>();
      for (const [, p] of per) if (typeof p.dipilih === 'number') pilihan.set(p.dipilih, (pilihan.get(p.dipilih) || 0) + 1);
      const s = isi?.get(k), i = k.lastIndexOf('~');
      return { jenis, kunci: k, section: jenis === 'Kuis' ? k.slice(0, i) : '', nomor: Number(k.slice(i + 1)), peta: s, slide: s?.slide ?? null,
        menjawab: per.length, benar: per.filter(([, p]) => p.benar === true).length, pilihan, pertama: new Map(per.map(([id, p]) => [id, p.benar === true])) };
    });
  };
  return [
    ...hasil('Kuis', d.filter(r => { const t = kirim.get(`${r.id}~${r.p.section}`); return r.jenis === 'quiz_answer' && (t === undefined || r.t <= t); }), peta?.kuis, r => `${r.p.section}~${r.p.soal}`),
    ...hasil('Latihan', d.filter(r => r.jenis === 'kc_answer'), peta?.latihan, r => `${r.p.block}~${r.p.soal}`)
      .sort((a, b) => (a.slide ?? 1e6) - (b.slide ?? 1e6)),
  ];
}

export interface BahanRapi { judul: string; mentah: Baris[]; nilai: Baris[]; h: Hitungan; peta: PetaModul | null; terpotong: boolean; disamarkan?: boolean }
export interface HasilRapi { lembar: XlsxSheet[]; soal: SoalHasil[]; catatan: string[] }

export function susunTarikanRapi(b: BahanRapi): HasilRapi {
  const { h, peta } = b;
  const bersih = bersihkan(b.mentah);
  const semua = bersih.raw.filter(r => !bersih.uji.has(r.id));
  const kohort = semua.filter(r => h.sesiDipakai.has(r.sid));
  const cfgSemua = semua.filter(r => r.jenis === 'session_start').map(r => r.p);
  const cfgKohort = kohort.filter(r => r.jenis === 'session_start').map(r => r.p);
  const maksCfg = (k: string) => Math.max(0, ...cfgSemua.map(p => Number(p[k]) || 0));
  const nilaiPer = new Map(b.nilai.map(r => [String(r.nip), r]));

  // ---------------------------------------------------------------- halaman
  const sv = semua.filter(r => r.jenis === 'slide_view' && r.p.key);
  const label = new Map([...kelompok(sv, r => r.p.key)].map(([k, g]) => [k, terbanyak(g.map(r => r.p.label)) as string]));
  for (const l of h.layar) label.set(l.kunci, l.label);
  const seksi = new Map([...kelompok(sv, r => r.p.key)].map(([k, g]) => [k, (terbanyak(g.map(r => r.p.section)) as string) ?? '']));
  for (const [n, x] of peta?.halaman || []) if (!seksi.has(`slide-${n}`)) { seksi.set(`slide-${n}`, x.section); label.set(`slide-${n}`, x.judul); }
  for (const k of peta?.kuis.keys() || []) { const s = k.slice(0, k.lastIndexOf('~')); if (!seksi.has(`quiz-${s}`)) seksi.set(`quiz-${s}`, s); }
  const adaRingkasan = peta ? peta.adaSampul : seksi.has('summary') || seksi.has('hero');
  if (adaRingkasan) { if (!seksi.has('hero')) seksi.set('hero', ''); if (!seksi.has('summary')) seksi.set('summary', ''); }
  const urut = urutLayar([...seksi.keys()], seksi), pos = new Map(urut.map((k, i) => [k, i]));
  const slideSemua = urut.filter(k => k.startsWith('slide-')), totalSlide = Math.max(maksCfg('total_slide'), slideSemua.length);
  const akhir = adaRingkasan ? 'summary' : slideSemua.length >= totalSlide ? urut[urut.length - 1] : null;
  const judulSec = new Map<string, string>(peta?.section || []);
  for (const p of cfgSemua) for (const [k, v] of Object.entries(p.section_titles || {})) judulSec.set(k, polos(v));
  const urutSec = [...new Set([...(peta?.section.keys() || []), ...[...seksi.values()].filter(Boolean).sort(urutKunci)])];
  const namaSec = (s: string) => (s ? judulSec.get(s) || `Bagian ${urutSec.indexOf(s) + 1}` : '-');
  const kuisKe = (s: string) => `Kuis ${urutSec.indexOf(s) + 1}`;
  const nama = (k: string) => (k === 'hero' ? 'Sampul' : k === 'summary' ? 'Ringkasan' : k.startsWith('quiz-') ? `${kuisKe(k.slice(5))}: ${namaSec(k.slice(5))}` : `${k.slice(6)}. ${label.get(k) || 'Tanpa judul'}`);
  const namaSlide = (n: unknown) => (ada(n) && n !== '' ? nama(`slide-${n}`) : TANPA);

  // ---------------------------------------------------------------- konten
  const urutSlide = <T extends { slide: number | null }>(a: [string, T][]) => a.sort((x, y) => (x[1].slide ?? 1e6) - (y[1].slide ?? 1e6) || urutKunci(x[0], y[0]));
  const kunciMenu = (p: Baris) => `${p.jenis}|${p.id}|${p.idx ?? ''}`;
  const klik = semua.filter(r => r.jenis === 'interaction' && !((r.p.jenis === 'tabs' || r.p.jenis === 'flow') && !r.p.idx));
  const JENIS: Record<string, string> = { accordion: 'Kartu lipat', tabs: 'Tab', flow: 'Langkah alur', modal: 'Jendela penjelasan' };
  type Isi = { slide: number | null; jenis: string; nama: string };
  const kumpul = (daftar: Map<string, Isi> | undefined, rows: Baris[], kunci: (r: Baris) => string, jenis: (r: Baris) => string) => {
    const m = new Map<string, Isi>();
    for (const [k, x] of daftar || []) if (peta!.halaman.get(x.slide!)?.cocok) m.set(k, { ...x });
    for (const r of rows) {
      const k = kunci(r), x = m.get(k) || (daftar?.has(k) ? { ...daftar.get(k)! } : { slide: null, jenis: jenis(r), nama: '' });
      if (ada(r.p.slide)) x.slide = r.p.slide;
      m.set(k, x);
    }
    return urutSlide([...m]);
  };
  const menu = kumpul(peta?.menu, klik, r => kunciMenu(r.p), r => JENIS[r.p.jenis] || r.p.jenis);
  const evVideo = semua.filter(r => r.jenis === 'video_progress' && r.p.block);
  const video = kumpul(peta?.video, evVideo, r => r.p.block, r => (/-v\d+$/.test(r.p.block) ? 'Video di HTML bebas' : 'Video'));
  const evArt = semua.filter(r => /^articulate_/.test(r.jenis) && r.p.blok);
  const art = kumpul(peta?.articulate, evArt, r => r.p.blok, () => 'Articulate');
  const evHtml = semua.filter(r => /^html_(aktif|catat|selesai)$/.test(r.jenis) && r.p.blok);
  const html = kumpul(peta?.html, evHtml, r => r.p.blok, () => 'HTML bebas');
  /* Draft memuat lebih banyak daripada yang dilaporkan modulnya: kelebihannya
     ditambahkan sesudah export, jadi peserta tidak pernah melihatnya. */
  const pangkas = (a: [string, Isi][], total: number, terekam: Set<string>) => {
    if (!total || a.length <= total) return;
    for (let i = a.length - 1; i >= 0; i--) if (!terekam.has(a[i][0])) a.splice(i, 1);
  };
  pangkas(menu, maksCfg('total_interaktif'), new Set(klik.map(r => kunciMenu(r.p))));
  pangkas(art, maksCfg('total_articulate'), new Set(evArt.map(r => r.p.blok)));
  if (video.filter(([k]) => !/-v\d+$/.test(k)).length > maksCfg('total_video') && maksCfg('total_video')) {
    const diputar = new Set(evVideo.map(r => r.p.block));
    for (let i = video.length - 1; i >= 0; i--) if (!diputar.has(video[i][0]) && !/-v\d+$/.test(video[i][0])) video.splice(i, 1);
  }
  // Butir tanpa nama (draft tidak tersedia) diberi nomor urut, bukan kode acak.
  [menu, video, art, html].forEach(a => a.forEach(([, x], i) => { if (!x.nama) x.nama = a === video || a === html ? (x.slide ? label.get(`slide-${x.slide}`) || '' : `nomor ${i + 1}`) : `butir ${i + 1} (nama tidak direkam)`; }));
  const sebut = (x: Isi) => `${x.jenis}${x.slide ? ` halaman ${x.slide}` : ''}: ${potong(x.nama, 90)}`;
  const nMenu = Math.max(maksCfg('total_interaktif'), menu.length), nVideo = Math.max(maksCfg('total_video'), video.length);
  const nArt = Math.max(maksCfg('total_articulate'), art.length), nHtml = html.length;

  const soal = hasilSoal(kohort, peta);
  const soalSemua = hasilSoal(semua, peta);
  const kc = soal.filter(s => s.jenis === 'Latihan'), secKuis = urutSec.filter(s => seksi.has(`quiz-${s}`) || soal.some(x => x.jenis === 'Kuis' && x.section === s));

  // ---------------------------------------------------------------- peserta
  const orang = [...kelompok(semua, r => r.id)].map(([id, r]) => {
    const ev = (j: string) => r.filter(x => x.jenis === j);
    const mulai = ev('session_start').map(x => x.p), cfg: Baris = mulai[mulai.length - 1] || {};
    const ms = new Map<string, number>(), kali = new Map<string, number>(), wajar = new Map<string, number>();
    let tuntas: number | null = null;
    for (const x of ev('slide_view')) {
      const k = x.p.key; if (!k) continue;
      ms.set(k, (ms.get(k) || 0) + (Number(x.p.ms) || 0)); kali.set(k, (kali.get(k) || 0) + 1);
      if (ada(x.p.min)) wajar.set(k, x.p.min);
      if (k === akhir && tuntas === null) tuntas = x.t;
    }
    const jauh = Math.max(-1, ...[...ms.keys()].map(k => pos.get(k) ?? -1));
    const sesi = [...kelompok(r, x => x.sid)].map(([, g]) => { const t = g.filter(x => x.jenis === 'session_end' && ada(x.p.total_ms)); return t.length ? Number(t[0].p.total_ms) : null; });
    const vid = new Map([...kelompok(ev('video_progress').filter(x => x.p.block), x => x.p.block)].map(([k, g]) => {
      const t = gabungTontonan([...kelompok(g, x => x.sid).values()].map(s => s.map(x => x.p)));
      return [k, { ...t, rinci: g.some(x => 'dur' in x.p || 'lompat' in x.p) }];
    }));
    const htm = new Map([...kelompok(r.filter(x => /^html_/.test(x.jenis) && x.p.blok), x => x.p.blok)].map(([k, g]) => {
      const a = g.filter(x => x.jenis === 'html_aktif').map(x => x.p), s = g.filter(x => x.jenis === 'html_selesai').map(x => x.p);
      const maks = (f: string) => Math.max(0, ...a.map(p => Number(p[f]) || 0));
      return [k, { ms: jumlah(a, p => Number(p.ms) || 0), lihat: maks('lihat'), wajar: maks('wajar'), total: maks('total'), objek: new Set(a.flatMap(p => p.objek || [])).size,
        isian: Object.assign({}, ...a.map(p => p.isian || {})) as Record<string, unknown>, catat: new Map(g.filter(x => x.jenis === 'html_catat').map(x => [String(x.p.nama || 'Catatan'), x.p.data])),
        selesai: s.length ? s[s.length - 1] : null }];
    }));
    const artikel = new Map([...kelompok(r.filter(x => /^articulate_/.test(x.jenis) && x.p.blok), x => x.p.blok)].map(([k, g]) => {
      const a = g.filter(x => x.jenis === 'articulate_aktif').map(x => x.p), s = g.filter(x => x.jenis === 'articulate_selesai' && ['passed', 'completed'].includes(x.p.status));
      return [k, { selesai: s.length ? s[0].t : null, ms: jumlah(a, p => Number(p.ms) || 0), objek: new Set(a.flatMap(p => p.objek || [])).size, aktif: a.length > 0 }];
    }));
    const kuis = new Map([...kelompok(ev('quiz_submit'), x => x.p.section)].map(([k, g]) => {
      const persen = g.map(x => (ada(x.p.persen) ? Number(x.p.persen) : x.p.total ? x.p.skor / x.p.total * 100 : 0)), z = g[g.length - 1].p;
      return [k, { pertama: persen[0], terbaik: Math.max(...persen, Number(z.persen_terbaik) || 0), lulus: z.lulus_terbaik ?? (g.some(x => ada(x.p.lulus)) ? g.some(x => x.p.lulus === true) : null), ulang: Math.max(g.length, Number(z.percobaan) || 0) - 1 }];
    }));
    // Refleksi: kiriman pertama per blok, sama dengan refleksi_rows di server.
    const refl = [...kelompok(ev('reflection_answer').filter(x => x.p.block && ada(x.p.sub)), x => x.p.block).values()].flatMap(g => { const a = Math.min(...g.map(x => x.p.sub)); return g.filter(x => x.p.sub === a); });
    const catatan = [...kelompok(ev('cocreation_note').filter(x => ada(x.p.id)), x => String(x.p.id)).values()]
      .map(g => g.reduce((a, c) => ((c.p.rev ?? c.p.ts ?? 0) >= (a.p.rev ?? a.p.ts ?? 0) ? c : a)).p).filter(p => p.deleted !== true).sort((x, y) => (x.ts || 0) - (y.ts || 0));
    const hari = r.map(x => Math.floor((x.t + 7 * 3600_000) / 86400_000));
    const namaOrang = r.map(x => x.nama).filter(Boolean).pop() || 'Tanpa nama', nip = id.startsWith('TANPA-NIP-') ? 'Tanpa NIP' : id;
    const n = nilaiPer.get(id), skor = new Map([...String(n?.rincian_komponen || '').matchAll(/([^;]+?) (\d+(?:\.\d+)?) \(bobot/g)].map(m => [m[1].trim(), Number(m[2])]));
    const kurang = [...String(n?.pengurang || '').matchAll(/-(\d+(?:\.\d+)?) ([^;]+)/g)].map(m => ({ poin: Number(m[1]), alasan: m[2] }));
    return {
      id, nama: String(namaOrang), nip, r, ev, mulai, cfg, ms, kali, wajar, tuntas, jauh, sesi, vid, htm, artikel, kuis, refl, catatan, hari, n, skor, kurang,
      baru: 'html_blok' in cfg, total: jumlah([...ms.values()], x => x), awal: r[0].t, akhir: r[r.length - 1].t,
      cepat: wajar.size ? slideSemua.filter(k => wajar.has(k) && ms.get(k)! < wajar.get(k)! * 0.5) : null,
      lewat: slideSemua.filter(k => pos.get(k)! < jauh && !ms.has(k)), klik: new Set(klik.filter(x => x.id === id).map(x => kunciMenu(x.p))),
      kcJawab: new Set(ev('kc_answer').map(x => `${x.p.block}~${x.p.soal}`)), pola: ev('pola_interaksi').length > 0, tegur: ev('teguran_ai'), respon: ev('teguran_ai_respon'), rw: ev('reading_warning').map(x => x.p),
    };
  }).sort((x, y) => x.nama.localeCompare(y.nama) || x.id.localeCompare(y.id));
  type Orang = typeof orang[number];
  const posisi = (o: Orang) => (o.tuntas !== null ? 'Tuntas (sampai akhir)' : o.jauh < 0 ? 'Belum membuka halaman' : `Berhenti di ${nama(urut[o.jauh])}`);
  const tinjau = (o: Orang) => (o.n?.perlu_ditinjau === 'YA' ? 'Ya' : o.pola ? 'Tidak' : TDK);
  const tanpaNilai = 'Tidak dapat dihitung';
  const belumRefl = (o: Orang) => (!('total_refleksi' in o.cfg) ? TDK : Number(o.cfg.total_refleksi) || h.refleksi.length ? BLM : 'Tidak ada di modul ini');
  const nilaiO = (o: Orang): Sel => (o.n ? Number(o.n.nilai_aktivitas) : tanpaNilai);
  const rataKuis = (o: Orang): Sel => (o.kuis.size ? satu(jumlah([...o.kuis.values()], x => x.terbaik) / o.kuis.size) : BLM);
  const htmlVideo = (k: string) => /-v\d+$/.test(k);
  /* Video di HTML bebas baru dikenali modul yang total_video-nya sudah
     menghitungnya; versi sebelumnya tidak merekam, bukan pesertanya tidak menonton. */
  const videoMungkin = (o: Orang, k: string) => o.vid.has(k) || !htmlVideo(k) || Number(o.cfg.total_video) >= nVideo;
  /* Video unggahan sebelum penanda `video_unggah`: lompatan & kecepatan tidak
     pernah terkirim. Kalau jenisnya tidak diketahui dan tidak ada tandanya,
     jangan ditulis "tidak ada lompatan". */
  const lompatTerekam = (cfg: Baris, k: string, v?: { lompat: boolean; rate: number }) => htmlVideo(k) || !!cfg.video_unggah || !!v?.lompat || (v?.rate ?? 1) > 1
    || (peta?.video.has(k) ? !peta.video.get(k)!.unggahan : false);

  // ---------------------------------------------------------------- kolom per peserta
  const K = <T,>(nama: string, arti: string, hitung: string, isi: (x: T) => Sel, lain: Partial<Kolom<T>> = {}): Kolom<T> => ({ nama, arti, hitung, isi, ...lain });
  const P = (nama: string, arti: string, hitung: string, isi: (o: Orang) => Sel, lain: Partial<Kolom<Orang>> = {}) => K<Orang>(nama, arti, hitung, isi, lain);
  const D: Partial<Kolom<Orang>> = { jenis: 'desimal' }, W: Partial<Kolom<Orang>> = { jenis: 'waktu', lebar: 17 }, G: Partial<Kolom<Orang>> = { jenis: 'persen' };
  const identitas = [
    P('No', 'Nomor urut.', 'Urut nama.', o => orang.indexOf(o) + 1, { lebar: 5 }),
    P('Nama', 'Nama peserta.', 'Dari LMS atau isian awal.', o => o.nama, { lebar: 26 }),
    P('NIP', b.disamarkan ? 'NIP SAMARAN, bukan NIP asli.' : 'NIP peserta, ditulis sebagai teks.', 'Dari LMS atau isian awal.', o => o.nip, { lebar: 21 }),
  ];
  const kPos = P('Posisi terjauh', 'Halaman paling jauh yang pernah dibuka.', 'Urutan halaman tertinggi dari semua kunjungan.', posisi, { lebar: 38 });
  const dasar = [...identitas, kPos];
  const perluMin = 'Hanya ada kalau modulnya mengirim waktu baca wajar (di-export sejak 21 Des 2026).';
  const nKc = kc.length;

  const ringkasan = [...identitas,
    P('Versi modul', 'Lama berarti modulnya di-export sebelum perekam lengkap ada.', 'Dari catatan mulai modul terakhir.', o => (o.baru ? 'Baru' : 'Lama'), { lebar: 9 }), kPos,
    P(`Halaman dibuka (dari ${totalSlide})`, 'Halaman materi yang pernah dibuka. Sampul, kuis, dan Ringkasan tidak dihitung.', 'Jumlah halaman berbeda.', o => slideSemua.filter(k => o.ms.has(k)).length),
    P('Nilai Aktivitas (0-100)', 'Kesungguhan mengikuti modul. Bukan nilai kepandaian.', 'Angka resmi server, jangan dihitung ulang.', nilaiO),
    P('Perlu ditinjau', 'Ada pola klik atau ketikan tidak lazim, atau pernah ditegur. Indikasi, bukan bukti.', 'Aturan Command Center.', tinjau),
    P('Total menit aktif', 'Waktu layar: lama peserta aktif di modul.', 'Waktu diam dan pindah tab tidak dihitung. Diam baru berhenti dihitung sesudah 4 menit (di halaman materi ditambah waktu baca wajarnya).', o => menit(o.total), D),
    P('Jumlah sesi', 'Berapa kali modul dibuka.', 'Satu kali buka sampai tutup = satu sesi.', o => o.sesi.length),
    P('Terakhir aktif (WIB)', 'Catatan terakhir peserta.', 'Jam perangkat peserta, diubah ke WIB.', o => waktuExcel(o.akhir), W),
    ...(secKuis.length ? [P('Rata-rata nilai kuis', 'Rata-rata nilai terbaik tiap kuis.', 'Kuis yang belum dikerjakan tidak dihitung nol.', rataKuis, D),
      P(`Kuis lulus (dari ${secKuis.length})`, 'Kuis yang sudah lulus.', 'Nilai terbaik dan batas lulus saat itu.', o => [...o.kuis.values()].filter(x => x.lulus).length)] : []),
    ...(nKc ? [P(`Soal latihan dijawab (dari ${nKc})`, 'Soal latihan singkat yang dijawab, benar atau salah.', 'Jumlah soal berbeda.', o => o.kcJawab.size)] : []),
    ...(nMenu ? [P(`Menu interaktif dibuka (dari ${nMenu})`, 'Kartu lipat, tab, langkah alur, dan jendela penjelasan yang dibuka.', 'Butir berbeda. Tab dan langkah pertama tidak dihitung karena terbuka sendiri.', o => o.klik.size)] : []),
    ...(nVideo ? [P(`Video sampai akhir (dari ${nVideo})`, 'Video yang diputar sampai minimal 95%.', 'Termasuk yang dilompati. Lihat lembar Video.', o => [...o.vid.values()].filter(v => v.maks >= 95).length)] : []),
    ...(nArt ? [P(`Articulate selesai (dari ${nArt})`, 'Konten Articulate yang melapor selesai.', 'Laporan dari kontennya sendiri.', o => [...o.artikel.values()].filter(a => a.selesai !== null).length)] : []),
    ...(nHtml ? [P(`Konten HTML dibuka (dari ${nHtml})`, 'Konten HTML bebas yang pernah tampil.', 'Jumlah konten berbeda.', o => (o.baru || o.htm.size ? o.htm.size : TDK))] : []),
    P('Refleksi', 'Apakah refleksi sudah dikirim.', 'Minimal satu kiriman.', o => (o.refl.length ? 'Terkirim' : belumRefl(o)), { lebar: 16 }),
  ];

  const KOMPONEN = ['Membaca halaman', 'Menu interaktif', 'Menonton video', 'Konten Articulate', 'Latihan singkat', 'Refleksi', 'Konten HTML interaktif'].filter(k => orang.some(o => o.skor.has(k)));
  const tutup = (o: Orang) => o.sesi.filter(ada);
  const alat = (o: Orang, i: number) => [...new Set(o.mulai.map(p => perangkat(p)[i]))].join(', ') || TDK;
  const potongan = (o: Orang, awal: string) => jumlah(o.kurang.filter(x => x.alasan.startsWith(awal)), x => x.poin);
  const kunjungan = [...dasar,
    P('Pertama buka (WIB)', 'Pertama kali membuka modul.', 'Jam perangkat peserta, diubah ke WIB.', o => waktuExcel(o.awal), W),
    P('Terakhir aktif (WIB)', 'Catatan terakhir peserta.', 'Jam perangkat peserta, diubah ke WIB.', o => waktuExcel(o.akhir), W),
    P('Jumlah sesi', 'Berapa kali modul dibuka.', 'Satu kali buka sampai tutup = satu sesi.', o => o.sesi.length),
    P('Jumlah hari belajar', 'Berapa tanggal berbeda.', 'Tanggal WIB.', o => new Set(o.hari).size),
    P('Rentang hari', 'Dari hari pertama sampai terakhir.', 'Hari pertama dihitung 1.', o => o.hari[o.hari.length - 1] - o.hari[0] + 1),
    P('Total menit aktif', 'Waktu layar, sama dengan lembar Ringkasan.', 'Jumlah menit aktif semua halaman.', o => menit(o.total), D),
    P('Menit modul terbuka', 'Dari modul dibuka sampai ditutup, termasuk saat diam atau pindah tab.', 'Hanya sesi yang punya catatan tutup.', o => (tutup(o).length ? menit(jumlah(tutup(o), x => x)) : TDK), D),
    P('Sesi terlama (menit)', 'Sesi paling panjang.', 'Dari catatan tutup modul.', o => (tutup(o).length ? menit(Math.max(...tutup(o))) : TDK), D),
    P('Sesi tanpa catatan tutup', 'Kalau lebih dari 0, menit modul terbuka lebih kecil dari sebenarnya.', 'Biasanya peramban ditutup paksa.', o => o.sesi.length - tutup(o).length),
    P('Tuntas', 'Ya kalau halaman terakhir modul sudah dibuka.', 'Dari catatan buka halaman.', o => (o.tuntas !== null ? 'Ya' : 'Belum')),
    P('Waktu tuntas (WIB)', 'Pertama kali sampai di halaman terakhir.', 'Saat kunjungan pertama ke halaman itu selesai.', o => (o.tuntas !== null ? waktuExcel(o.tuntas) : 'Belum tuntas'), W),
    P('Jam dari pertama buka sampai tuntas', 'Jarak waktu, termasuk saat tidak belajar.', 'Waktu tuntas dikurangi pertama buka.', o => (o.tuntas !== null ? satu((o.tuntas - o.awal) / 3600_000) : 'Belum tuntas'), D),
    ...KOMPONEN.map(k => P(`${k} (skor 0-100)`, 'Skor bagian ini sebelum dikalikan bobot.', 'Rumus resmi server. "Tidak ikut dihitung" = bagian itu tidak ada atau tidak direkam.', o => o.skor.get(k) ?? 'Tidak ikut dihitung', { sejenis: '‹Bagian› (skor 0-100)', lebar: 15, nolPenting: true })),
    P('Nilai sebelum bonus dan pengurang', 'Gabungan skor semua bagian sesuai bobotnya.', 'Jumlah skor kali bobot dibagi jumlah bobot. Selisih kecil bisa muncul karena skor sudah dibulatkan.', o => { const b = [...String(o.n?.rincian_komponen || '').matchAll(/ (\d+(?:\.\d+)?) \(bobot (\d+(?:\.\d+)?)%\)/g)].map(m => [Number(m[1]), Number(m[2])]), n = jumlah(b, x => x[1]); return n ? satu(jumlah(b, x => x[0] * x[1]) / n) : tanpaNilai; }, D),
    P('Bonus catatan bersama', 'Tambahan karena menulis catatan bersama.', 'Diberikan sekali.', o => (o.n ? Number(o.n.bonus) || 0 : tanpaNilai)),
    P('Pengurang karena tetap lanjut', 'Potongan karena tetap lanjut sesudah diingatkan membaca cepat.', 'Paling banyak 15.', o => (o.n ? potongan(o, 'Memaksa') : tanpaNilai)),
    P('Pengurang karena teguran', 'Potongan karena teguran.', 'Teguran 1: 10. Teguran 2: 20. Teguran 3 dan seterusnya: 30.', o => (!o.n ? tanpaNilai : o.pola || o.tegur.length ? potongan(o, 'Ditegur') : TDK)),
    P('Nilai Aktivitas (0-100)', 'Sama dengan lembar Ringkasan.', 'Angka resmi server.', nilaiO),
    ...['Perangkat', 'Peramban', 'Sistem operasi'].map((t, i) => P(t, `${t} yang dipakai.`, 'Laptop berlayar sentuh bisa terbaca sebagai HP/tablet.', o => alat(o, i), { lebar: 13 })),
  ];

  const halaman = [...dasar,
    P('Halaman dibaca terlalu cepat', 'Halaman yang waktunya kurang dari separuh waktu baca wajar.', `238 kata per menit. ${perluMin}`, o => (o.cepat ? o.cepat.length : TDK)),
    P('Nama halaman yang terlalu cepat', 'Halaman mana saja.', 'Sama dengan kolom sebelumnya.', o => (o.cepat ? o.cepat.map(nama).join('; ') || 'Tidak ada' : TDK), { lebar: 40 }),
    P('Diingatkan membaca cepat (kali)', 'Berapa kali modul mengingatkan.', 'Muncul sebelum kuis.', o => o.rw.length),
    P('Memilih tetap lanjut (kali)', 'Tetap lanjut sesudah diingatkan.', 'Pilihan "yakin".', o => o.rw.filter(p => p.choice === 'yakin').length),
    P('Memilih kembali membaca (kali)', 'Kembali membaca sesudah diingatkan.', 'Pilihan "kembali".', o => o.rw.filter(p => p.choice === 'kembali').length),
    P('Halaman paling lama', 'Halaman dengan menit aktif terbanyak.', 'Dari total menit aktif.', o => { const k = [...o.ms].sort((x, y) => y[1] - x[1])[0]; return k ? nama(k[0]) : BUKA; }, { lebar: 34 }),
    P('Halaman yang dilewati', 'Halaman materi sebelum posisi terjauh yang tidak pernah dibuka.', 'Terbuka kurang dari 0,4 detik dianggap tidak dibuka.', o => o.lewat.map(nama).join('; ') || 'Tidak ada', { lebar: 34 }),
    ...urut.map(k => P(`${nama(k)} (menit)`, 'Menit aktif di halaman itu.', 'Jumlah semua kunjungan. "Belum dibuka" kalau tidak pernah dibuka.', o => (o.ms.has(k) ? menit(o.ms.get(k)!) : BUKA), { ...D, sejenis: '‹Halaman› (menit)', lebar: 13 })),
    ...urut.map(k => P(`${nama(k)} (kali)`, 'Berapa kali halaman itu dibuka.', 'Kembali dari tab lain juga dihitung.', o => o.kali.get(k) || 0, { sejenis: '‹Halaman› (kali)', lebar: 13, grup: 'kali' })),
  ];

  const lbMenu = [...dasar,
    P(`Butir dibuka (dari ${nMenu})`, 'Butir menu yang dibuka.', 'Butir berbeda.', o => o.klik.size),
    P('Persen dibuka', 'Butir dibuka dibanding seluruh butir.', 'Dibagi jumlah butir.', o => (nMenu ? Math.min(1, o.klik.size / nMenu) : 0), G),
    ...menu.map(([k, x]) => P(sebut(x), 'Apakah butir itu pernah dibuka.', 'Diklik minimal sekali.', o => (o.klik.has(k) ? 'Dibuka' : BUKA), { sejenis: '‹Jenis menu› halaman ‹nomor›: ‹nama butir›', lebar: 15, grup: `m${x.slide}` })),
  ];

  type V = NonNullable<ReturnType<Orang['vid']['get']>>;
  const lewatDetik = (v: V) => jumlah(v.titik, t => { const [a, z] = t.split('-').map(s => s.split(':').reduce((n, x) => n * 60 + Number(x), 0)); return z > a ? z - a : 0; });
  const lbVideo = [...dasar,
    P(`Video diputar (dari ${nVideo})`, 'Video yang pernah diputar.', 'Video berbeda.', o => o.vid.size),
    P('Total ditonton ulang (kali)', 'Berapa kali video diputar lagi sesudah selesai. Dianggap tanda baik.', 'Minimal 20% durasi, termasuk di hari lain.', o => (o.vid.size && ![...o.vid.values()].some(v => v.rinci) ? TDK : jumlah([...o.vid.values()], v => v.ulang))),
    ...video.flatMap(([k, x]) => {
      const s = sebut(x), v = (t: string, arti: string, hit: string, isi: (v: V, o: Orang) => Sel, lain: Partial<Kolom<Orang>> = {}) =>
        P(`${s}: ${t}`, arti, hit, o => { const q = o.vid.get(k); return q ? isi(q, o) : videoMungkin(o, k) ? BLM : TDK; }, { sejenis: `‹Video›: ${t}`, lebar: 15, grup: k, ...lain });
      const rekam = (q: V, o: Orang, isi: Sel) => (lompatTerekam(o.cfg, k, q) ? isi : TDK);
      return [
        v('terjauh diputar', 'Titik terjauh yang dicapai.', 'Bisa 100% walaupun ada yang dilompati.', q => q.maks / 100, G),
        v('benar-benar ditonton', 'Porsi yang benar-benar diputar pada tontonan pertama.', 'Titik terjauh dikurangi bagian yang dilompati.', (q, o) => (q.lompat && !(q.dur && q.titik.length) ? TDK : rekam(q, o, Math.max(0, q.maks / 100 - (q.dur ? lewatDetik(q) / q.dur : 0)))), G),
        v('bagian dilompati', 'Bagian yang dilompati, menit:detik.', 'Hanya tontonan pertama.', (q, o) => rekam(q, o, q.titik.join('; ') || (q.lompat ? 'Ada, bagiannya tidak direkam' : 'Tidak ada'))),
        v('kecepatan tertinggi', 'Kecepatan putar tercepat. 1 = normal.', 'Hanya tontonan pertama.', (q, o) => rekam(q, o, q.rate)),
        v('tontonan pertama utuh', 'Ya kalau sampai akhir tanpa lompatan.', 'Minimal 95%. Kecepatan tidak memengaruhi.', (q, o) => rekam(q, o, q.selesai && !q.lompat ? 'Ya' : 'Tidak')),
        v('ditonton ulang (kali)', 'Diputar lagi sesudah selesai.', 'Minimal 20% durasi.', q => (q.rinci ? q.ulang : TDK)),
      ];
    }),
  ];

  const objekBlok = (o: Orang, k: string) => Number(o.cfg.art_objek_blok?.[k]) || 0;
  const maksObjek = (k: string) => Math.max(0, ...orang.map(o => objekBlok(o, k)));
  const bukaSlide = (o: Orang, x: Isi) => x.slide !== null && o.ms.has(`slide-${x.slide}`);
  const status = (m?: number, w?: number): Sel => (!w ? TDK : m! < w / 2 ? 'Terlalu cepat' : m! > w * 3 ? 'Lama' : 'Wajar');
  const lbArt = [...dasar,
    ...art.flatMap(([k, x]) => {
      const s = sebut(x), n = maksObjek(k), a = (t: string, arti: string, hit: string, isi: (q: NonNullable<ReturnType<Orang['artikel']['get']>>, o: Orang) => Sel, lain = {}) =>
        P(`${s}: ${t}`, arti, hit, o => { const q = o.artikel.get(k); return q ? isi(q, o) : bukaSlide(o, x) ? (t === 'selesai' ? 'Belum selesai' : o.cfg.art_aktif || t === 'waktu selesai (WIB)' ? BLM : TDK) : BLM; }, { sejenis: `‹Articulate›: ${t.replace(/\d+/, '‹jumlah›')}`, lebar: 15, grup: k, ...lain });
      return [
        a('selesai', 'Apakah kontennya melapor selesai.', 'Laporan dari kontennya sendiri.', q => (q.selesai !== null ? 'Selesai' : 'Belum selesai')),
        a('waktu selesai (WIB)', 'Pertama kali melapor selesai.', 'Diubah ke WIB.', q => (q.selesai !== null ? waktuExcel(q.selesai) : 'Belum selesai'), W),
        a('menit aktif', 'Menit aktif di dalam konten.', 'Diam lebih dari 4 menit tidak dihitung.', q => (q.aktif ? menit(q.ms) : TDK), D),
        a(n ? `objek dicoba (dari ${n})` : 'objek dicoba', 'Tombol atau titik sentuh berbeda yang diklik.', 'Objek berbeda dari semua kunjungan.', q => (q.aktif ? q.objek : TDK)),
      ];
    }),
    ...html.flatMap(([k, x]) => {
      const s = sebut(x), punya = orang.map(o => o.htm.get(k)).filter(ada), total = Math.max(0, ...punya.map(q => q.total));
      const c = (t: string, arti: string, hit: string, isi: (q: NonNullable<ReturnType<Orang['htm']['get']>>) => Sel, lain = {}, sej = t) =>
        P(`${s}: ${t}`, arti, hit, o => { const q = o.htm.get(k); return q ? isi(q) : o.baru ? BLM : TDK; }, { sejenis: `‹HTML bebas›: ${sej}`, lebar: 15, grup: k, ...lain });
      const isian = [...new Set(punya.flatMap(q => Object.keys(q.isian)))], catat = [...new Set(punya.flatMap(q => [...q.catat.keys()]))];
      const maks = Math.max(0, ...punya.map(q => Number(q.selesai?.maks) || 0));
      return [
        c('menit tampil', 'Lama konten terlihat di layar.', 'Tab terbuka dan peserta tidak diam lebih dari 4 menit.', q => menit(q.ms), D),
        c('kecepatan baca', 'Terlalu cepat, Wajar, atau Lama.', 'Kurang dari separuh waktu wajar = Terlalu cepat; lebih dari 3 kali = Lama.', q => status(q.ms, q.wajar)),
        c('terlihat sampai', 'Seberapa jauh kontennya digulir.', 'Bagian terbawah yang pernah tampil.', q => q.lihat / 100, G),
        ...(total ? [c(`elemen dicoba (dari ${total})`, 'Tombol, isian, atau pilihan yang dicoba.', 'Elemen berbeda.', q => q.objek, {}, 'elemen dicoba (dari ‹jumlah›)')] : []),
        ...(punya.some(q => q.selesai) ? [c('selesai', 'Apakah kontennya melapor selesai.', 'Hanya kalau penyusun memasang laporannya.', q => (q.selesai ? 'Selesai' : 'Belum selesai'))] : []),
        ...(punya.some(q => ada(q.selesai?.skor)) ? [c(maks ? `skor (dari ${maks})` : 'skor', 'Skor yang dilaporkan konten itu.', 'Laporan terakhir.', q => (ada(q.selesai?.skor) ? Number(q.selesai!.skor) : 'Belum ada skor'), {}, 'skor')] : []),
        ...isian.map(l => c(`isian "${potong(l, 100)}"`, 'Isian terakhir peserta.', 'Paling banyak 200 huruf. Kata sandi tidak direkam.', q => String(q.isian[l] ?? '') || 'Tidak diisi', { lebar: 30 }, 'isian "‹nama isian›"')),
        ...catat.map(l => c(`catatan "${potong(l, 100)}"`, 'Catatan yang dikirim dari HTML buatan penyusun.', 'Catatan terakhir.', q => String(q.catat.get(l) ?? '') || 'Tidak ada', { lebar: 24 }, 'catatan "‹nama catatan›"')),
      ];
    }),
  ];

  const teksSoal = (s: SoalHasil) => s.peta?.soal || 'Teks soal tidak tersedia';
  const hasilKuis = new Map(soalSemua.map(s => [`${s.jenis}~${s.kunci}`, s]));
  const lbKuis = [...dasar,
    ...secKuis.flatMap(sec => {
      const q = (t: string, arti: string, hit: string, isi: (x: NonNullable<ReturnType<Orang['kuis']['get']>>) => Sel, lain = {}) =>
        P(`${kuisKe(sec)}: ${t}`, arti, hit, o => { const x = o.kuis.get(sec); return x ? isi(x) : BLM; }, { sejenis: `Kuis ‹nomor›: ${t}`, lebar: 14, grup: sec, ...lain });
      return [
        q('nilai pertama', 'Nilai percobaan pertama.', 'Soal benar dibagi jumlah soal.', x => satu(x.pertama)), q('nilai terbaik', 'Nilai tertinggi.', 'Dari semua percobaan.', x => satu(x.terbaik)),
        q('lulus', 'Apakah nilai terbaik mencapai batas lulus.', 'Batas lulus saat mengerjakan.', x => (x.lulus === null ? TDK : x.lulus ? 'Lulus' : 'Belum lulus')),
        q('mengulang (kali)', 'Berapa kali mengulang.', 'Jumlah percobaan dikurangi satu.', x => x.ulang),
        ...soal.filter(s => s.jenis === 'Kuis' && s.section === sec).map(s => P(`${kuisKe(sec)}: soal ${s.nomor}. ${potong(teksSoal(s), 140)}`, 'Hasil percobaan pertama.', 'Percobaan ulang tidak mengubah kolom ini.',
          o => { const x = hasilKuis.get(`Kuis~${s.kunci}`)!.pertama.get(o.id); return x === undefined ? BLM : x ? 'Benar' : 'Salah'; }, { sejenis: 'Kuis ‹nomor›: soal ‹nomor›. ‹teks soal›', lebar: 22, grup: sec })),
      ];
    }),
    ...kc.map((s, i) => P(`Latihan ${i + 1}${s.slide ? ` halaman ${s.slide}` : ''}: ${potong(teksSoal(s), 140)}`, 'Hasil latihan singkat di tengah materi.', 'Dari jawaban pertama. "Salah, lalu benar" kalau boleh dicoba lagi.',
      o => { const x = hasilKuis.get(`Latihan~${s.kunci}`)!.pertama.get(o.id); return x === undefined ? BLM : x ? 'Benar' : o.ev('kc_answer').some(r => `${r.p.block}~${r.p.soal}` === s.kunci && r.p.benar === true) ? 'Salah, lalu benar' : 'Salah'; },
      { sejenis: 'Latihan ‹nomor› halaman ‹nomor›: ‹teks soal›', lebar: 22, grup: 'kc' })),
  ];

  const tanya = new Map<string, { q: string; slide: number | null; no: number }>();
  for (const o of orang) for (const x of o.refl) { const k = `${x.p.block}~${x.p.id}`; if (!tanya.has(k)) tanya.set(k, { q: polos(x.p.q), slide: x.p.slide ?? null, no: x.p.no || 0 }); }
  const lbRefl = [...dasar,
    P('Refleksi dikirim (WIB)', 'Kapan refleksi dikirim.', 'Kiriman pertama.', o => (o.refl.length ? waktuExcel(Math.min(...o.refl.map(x => x.t))) : belumRefl(o)), W),
    P('Jawaban yang ditempel', 'Porsi huruf yang ditempel, bukan diketik.', 'Menempel dari catatan sendiri juga terhitung.', o => { const p = o.ev('reflection_submit')[0]?.p; return p ? (ada(p.tempel) ? Number(p.tempel) : TDK) : belumRefl(o); }, G),
    ...[...tanya].sort((x, y) => (x[1].slide ?? 1e6) - (y[1].slide ?? 1e6) || x[1].no - y[1].no).map(([k, t]) => P(`Refleksi${t.slide ? ` halaman ${t.slide}` : ''}: ${potong(t.q, 160)}`, 'Jawaban lengkap peserta.', 'Beberapa pilihan dipisah titik koma.',
      o => { const p = o.refl.find(x => `${x.p.block}~${x.p.id}` === k)?.p; return !p ? belumRefl(o) : p.tipe === 'isian' ? String(p.teks || '') || 'Tidak diisi' : [...(p.pilihan || []), p.lainnya].filter(Boolean).join('; ') || 'Tidak diisi'; }, { sejenis: 'Refleksi halaman ‹nomor›: ‹pertanyaan›', lebar: 44 })),
    P('Jumlah catatan bersama', 'Catatan bersama yang ditulis.', 'Yang dihapus peserta tidak dihitung.', o => o.catatan.length),
    P('Isi catatan bersama', 'Tulisan lengkap beserta halamannya.', 'Versi terakhir kalau disunting.', o => o.catatan.map(c => `${ada(c.slide) ? `Halaman ${c.slide}: ` : ''}${c.text || ''}`).join('\n') || 'Tidak menulis catatan', { lebar: 60 }),
  ];

  const RESPON: Record<string, string> = { lanjut: 'menyatakan mengerjakan sendiri, lalu lanjut', verifikasi_ok: 'berhasil mengetik ulang kata', verifikasi_salah: 'salah mengetik ulang kata', verifikasi_irama: 'kata benar, irama ketikan belum sesuai, diberi kata baru' };
  const lbTinjau = [...dasar,
    P('Alasan ditandai', 'Pola yang membuat peserta ditandai. Indikasi yang perlu dicek, bukan bukti.', 'Aturan Command Center.', o => netral(o.n?.alasan_ditinjau || '') || 'Tidak ada rincian', { lebar: 60 }),
    P('Jumlah teguran', 'Berapa kali modul menegur.', 'Dari catatan teguran.', o => o.tegur.length),
    P('Teguran pertama (WIB)', 'Kapan teguran pertama muncul.', 'Jam perangkat peserta, diubah ke WIB.', o => (o.tegur.length ? waktuExcel(o.tegur[0].t) : 'Tidak pernah ditegur'), W),
    P('Halaman tempat ditegur', 'Halaman yang terbuka saat teguran.', 'Berurutan.', o => o.tegur.map(x => namaSlide(x.p.slide)).join('; ') || 'Tidak pernah ditegur', { lebar: 36 }),
    P('Respons peserta', 'Yang dilakukan sesudah ditegur.', 'Berurutan per teguran.', o => o.respon.map(x => `Teguran ${x.p.ke}: ${RESPON[x.p.respon] || x.p.respon}`).join('; ') || 'Tidak ada', { lebar: 44 }),
    P('Pengurang karena teguran', 'Potongan Nilai Aktivitas karena teguran.', 'Teguran 1: 10. Teguran 2: 20. Teguran 3 dan seterusnya: 30.', o => potongan(o, 'Ditegur')),
    P('Nilai Aktivitas (0-100)', 'Sama dengan lembar Ringkasan.', 'Angka resmi server.', nilaiO), P('Total menit aktif', 'Sama dengan lembar Ringkasan.', 'Jumlah menit aktif semua halaman.', o => menit(o.total), D),
    P('Rata-rata nilai kuis', 'Sama dengan lembar Ringkasan.', 'Rata-rata nilai terbaik.', rataKuis, D),
  ];

  // ---------------------------------------------------------------- kondisi (kohort yang sama dengan hitung())
  const idKohort = new Set(kohort.map(r => r.id)), N = h.kohort.peserta;
  const layar = new Map(h.layar.map(l => [l.kunci, l]));
  const pakai = (rows: Baris[], kunci: (r: Baris) => string) => { const m = new Map<string, Set<string>>(); for (const r of rows) if (h.sesiDipakai.has(r.sid)) { const k = kunci(r); (m.get(k) || m.set(k, new Set()).get(k)!).add(r.id); } return m; };
  const bukaMenu = pakai(klik, r => kunciMenu(r.p)), hv = new Map(h.video.map(v => [v.blok as string, v]));
  /* Tontonan per orang di kohort, dengan aturan yang sama dengan hitung(). */
  const tonton = new Map(video.map(([k]) => [k, [...kelompok(kohort.filter(r => r.jenis === 'video_progress' && r.p.block === k), r => r.id).values()].map(g => gabungTontonan([...kelompok(g, r => r.sid).values()].map(s => s.map(r => r.p))))]));
  const durVideo = (k: string) => Math.max(0, ...(tonton.get(k) || []).map(t => t.dur));
  const utuhTahu = (k: string) => cfgKohort.length > 0 && (htmlVideo(k) || (peta?.video.has(k) && !peta.video.get(k)!.unggahan) || cfgKohort.every(p => p.video_unggah));
  const halPeta = (k: string) => { const x = k.startsWith('slide-') ? peta?.halaman.get(Number(k.slice(6))) : undefined; return x?.cocok ? x : undefined; };
  const wajarKohort = (k: string) => Math.max(0, ...kohort.filter(r => r.jenis === 'slide_view' && r.p.key === k).map(r => Number(r.p.min) || 0));
  const persenSoal = (a: SoalHasil[]): Sel => { const n = jumlah(a, s => s.menjawab); return n ? jumlah(a, s => s.benar) / n : 'Belum ada yang menjawab'; };
  const soalHal = (k: string) => (k.startsWith('quiz-') ? soal.filter(s => s.jenis === 'Kuis' && s.section === k.slice(5)) : k.startsWith('slide-') ? soal.filter(s => s.slide === Number(k.slice(6))) : []);
  const NIHIL = 'Tidak ada di halaman ini';
  type Hal = { k: string; i: number };
  const H = (n: string, a: string, c: string, isi: (x: Hal) => Sel, lain: Partial<Kolom<Hal>> = {}) => K<Hal>(n, a, c, isi, lain);
  const lewatHal = (k: string) => orang.filter(o => idKohort.has(o.id) && o.lewat.includes(k)).length;
  const kondisiModul = [
    H('No', 'Urutan halaman di modul.', 'Sampul, materi, kuis tiap bagian, Ringkasan.', x => x.i + 1, { lebar: 5 }), H('Halaman', 'Judul halaman.', 'Dari rekaman, atau dari draft kalau belum pernah dibuka.', x => nama(x.k), { lebar: 38 }),
    H('Bagian', 'Bagian modul.', 'Dari rekaman atau draft.', x => namaSec(seksi.get(x.k) || ''), { lebar: 24 }),
    H('Teknik penjelasan', 'Cara halaman ini menjelaskan materinya.', 'Dibaca dari susunan blok di draft modul.', x => (x.k.startsWith('quiz-') ? 'Kuis' : !x.k.startsWith('slide-') ? '-' : halPeta(x.k)?.teknik.join('; ') || (peta ? 'Tidak diketahui (draft berubah)' : TANPA)), { lebar: 34 }),
    H('Peserta yang membuka', 'Pernah membuka halaman ini.', 'Peserta berbeda.', x => layar.get(x.k)?.peserta || 0), H('Persen peserta', 'Dibanding seluruh peserta.', `Dibagi ${N} peserta.`, x => (N ? (layar.get(x.k)?.peserta || 0) / N : 0), { jenis: 'persen' }),
    H('Berhenti di sini', 'Posisi terjauhnya halaman ini.', 'Peserta yang tuntas tidak dihitung.', x => (x.k === akhir ? 0 : layar.get(x.k)?.berhenti || 0)),
    H('Melewati halaman ini', 'Sudah maju lebih jauh tanpa membuka halaman ini.', 'Hanya halaman materi.', x => lewatHal(x.k)),
    H('Rata-rata kali dibuka', 'Rata-rata dibuka per peserta.', 'Dari peserta yang membuka.', x => satu(layar.get(x.k)?.kunjungan || 0), { jenis: 'desimal' }),
    H('Menit aktif (nilai tengah)', 'Setengah peserta lebih lama, setengah lebih singkat.', 'Dari total menit aktif tiap peserta.', x => (layar.has(x.k) ? satu(layar.get(x.k)!.median! / 60) : BUKA), { jenis: 'desimal' }),
    H('Waktu baca wajar (menit)', 'Perkiraan waktu membaca TEKS halaman, tanpa video dan simulasi.', 'Jumlah kata dibagi 238 per menit. Kalau tidak direkam, diperkirakan dari teks di draft.', x => { if (!x.k.startsWith('slide-')) return '-'; const w = wajarKohort(x.k) || (halPeta(x.k)?.kata || 0) / 238 * 60000; return w ? menit(w) : TDK; }, { jenis: 'desimal' }),
    H('Durasi video (menit)', 'Total panjang video di halaman ini.', 'Bandingkan menit aktif dengan waktu baca wajar DITAMBAH kolom ini.', x => { const v = video.filter(([, y]) => `slide-${y.slide}` === x.k); return !v.length ? 0 : v.every(([k]) => durVideo(k)) ? satu(jumlah(v, ([k]) => durVideo(k)) / 60) : TDK; }, { jenis: 'desimal' }),
    H('Membaca terlalu cepat (peserta)', 'Kurang dari separuh waktu baca wajar.', perluMin, x => (!x.k.startsWith('slide-') ? '-' : layar.get(x.k)?.cepatN ? layar.get(x.k)!.cepat : layar.has(x.k) ? TDK : BUKA)),
    H('Butir menu di halaman ini', 'Kartu lipat, tab, langkah alur, jendela penjelasan.', 'Tanpa draft hanya butir yang pernah dibuka.', x => menu.filter(([, y]) => `slide-${y.slide}` === x.k).length),
    H('Rata-rata porsi butir dibuka', 'Porsi butir yang dibuka oleh peserta yang membuka halaman ini.', 'Rincian tiap butir di lembar Kondisi Konten.', x => { const m = menu.filter(([, y]) => `slide-${y.slide}` === x.k), n = layar.get(x.k)?.peserta || 0; return !m.length ? NIHIL : n ? Math.min(1, jumlah(m, ([k]) => bukaMenu.get(k)?.size || 0) / (m.length * n)) : BUKA; }, { jenis: 'persen' }),
    H('Soal terkait halaman ini', 'Latihan di halaman ini, soal kuis yang ditandai dijelaskan di sini, atau semua soal kuis itu.', 'Tanda "Dijelaskan di halaman" diisi penyusun di tab Kuis.', x => soalHal(x.k).length),
    H('Persen benar soal terkait', 'Porsi jawaban pertama yang benar.', 'Semua jawaban pertama pada soal terkait.', x => (soalHal(x.k).length ? persenSoal(soalHal(x.k)) : NIHIL), { jenis: 'persen' }),
  ];

  type Kon = { k: string; x: Isi; macam: 'menu' | 'video' | 'art' | 'html' };
  const konten: Kon[] = ([['menu', menu], ['video', video], ['art', art], ['html', html]] as const).flatMap(([macam, a]) => a.map(([k, x]) => ({ k, x, macam })))
    .sort((a, z) => (a.x.slide ?? 1e6) - (z.x.slide ?? 1e6));
  const pakaiArt = pakai(evArt, r => r.p.blok), pakaiHtml = pakai(evHtml, r => r.p.blok);
  const nPakai = (c: Kon) => (c.macam === 'menu' ? bukaMenu.get(c.k)?.size : c.macam === 'video' ? tonton.get(c.k)?.length : (c.macam === 'art' ? pakaiArt : pakaiHtml).get(c.k)?.size) || 0;
  const bukaHal = (c: Kon) => (c.x.slide !== null ? layar.get(`slide-${c.x.slide}`)?.peserta || 0 : 0);
  const punyaArt = (k: string) => orang.filter(o => idKohort.has(o.id)).map(o => o.artikel.get(k)).filter(ada), punyaHtml = (k: string) => orang.filter(o => idKohort.has(o.id)).map(o => o.htm.get(k)).filter(ada);
  /* Tidak ada satu pun rekaman video di HTML bebas dan modulnya memang belum
     mengenalinya: "0 peserta" di sini akan salah dibaca sebagai tidak diminati. */
  const takTerekam = (c: Kon) => !nPakai(c) && ((c.macam === 'video' && htmlVideo(c.k) && maksCfg('total_video') < nVideo) || (c.macam === 'html' && !orang.some(o => o.baru)));
  const C = (n: string, a: string, c: string, isi: (x: Kon) => Sel, lain: Partial<Kolom<Kon>> = {}) => K<Kon>(n, a, c, x => (n !== 'Halaman' && n !== 'Jenis' && n !== 'Nama' && n !== 'Peserta yang membuka halamannya' && takTerekam(x) ? TDK : isi(x)), lain);
  const kondisiKonten = [
    C('Halaman', 'Tempat konten ini.', 'Dari rekaman atau draft.', c => namaSlide(c.x.slide), { lebar: 36 }), C('Jenis', 'Jenis konten.', 'Dari draft; tanpa draft dari rekaman.', c => c.x.jenis, { lebar: 20 }), C('Nama', 'Nama konten.', 'Dari draft. Rekaman hanya menyimpan kode.', c => c.x.nama, { lebar: 40 }),
    C('Peserta yang membuka halamannya', 'Pernah membuka halaman tempat konten ini.', 'Peserta berbeda.', bukaHal), C('Peserta yang memakai', 'Membuka, memutar, atau mencoba konten ini.', 'Peserta berbeda.', nPakai),
    C('Persen yang memakai', 'Dari yang membuka halamannya.', 'Dibagi peserta yang membuka halaman.', c => (bukaHal(c) ? Math.min(1, nPakai(c) / bukaHal(c)) : BUKA), { jenis: 'persen' }),
    C('Selesai atau utuh (peserta)', 'Video: tontonan pertama utuh. Articulate dan HTML: melapor selesai.', 'HTML hanya melapor kalau penyusun memasangnya.', c => (c.macam === 'video' ? (utuhTahu(c.k) ? tonton.get(c.k)!.filter(t => t.selesai && !t.lompat).length : TDK) : c.macam === 'art' ? punyaArt(c.k).filter(a => a.selesai !== null).length : c.macam === 'html' ? (punyaHtml(c.k).some(q => q.selesai) ? punyaHtml(c.k).filter(q => q.selesai).length : 'Tidak ada laporan selesai') : '-')),
    C('Durasi video (menit)', 'Panjang video.', 'Dari rekaman.', c => (c.macam !== 'video' ? '-' : durVideo(c.k) ? satu(durVideo(c.k) / 60) : TDK), { jenis: 'desimal' }),
    C('Rata-rata terjauh diputar', 'Seberapa jauh video diputar.', 'Dari peserta yang memutar.', c => (c.macam !== 'video' ? '-' : nPakai(c) ? jumlah(tonton.get(c.k)!, t => t.maks) / nPakai(c) / 100 : BUKA), { jenis: 'persen' }),
    C('Melompati (peserta)', 'Melompati sebagian video.', 'Hanya tontonan pertama.', c => (c.macam !== 'video' ? '-' : utuhTahu(c.k) ? hv.get(c.k)?.lompat || 0 : TDK)),
    C('Mempercepat (peserta)', 'Memutar lebih cepat dari normal.', 'Hanya tontonan pertama.', c => (c.macam !== 'video' ? '-' : utuhTahu(c.k) ? hv.get(c.k)?.dipercepat || 0 : TDK)),
    C('Menit yang paling sering dilompati', 'Bagian yang dilompati lebih dari satu peserta.', 'Per menit, tiga terbanyak.', c => { if (c.macam !== 'video') return '-'; if (!utuhTahu(c.k)) return TDK; const n = new Map<string, number>(); for (const t of tonton.get(c.k)!) for (const m of menitTerlompat(t.titik)) n.set(m, (n.get(m) || 0) + 1); return [...n].filter(x => x[1] > 1).sort((a, z) => z[1] - a[1]).slice(0, 3).map(([m, x]) => `${m} (${x} peserta)`).join('; ') || 'Tidak ada yang sama'; }, { lebar: 36 }),
    C('Menonton ulang (peserta)', 'Menonton lagi sesudah selesai.', 'Minimal 20% durasi.', c => (c.macam !== 'video' ? '-' : durVideo(c.k) ? hv.get(c.k)?.ulang || 0 : TDK)),
    C('Menit aktif (nilai tengah)', 'Lama di dalam Articulate atau HTML.', 'Dari peserta yang memakai.', c => { const a = c.macam === 'art' ? punyaArt(c.k).filter(q => q.aktif).map(q => q.ms) : c.macam === 'html' ? punyaHtml(c.k).map(q => q.ms) : null; return a ? (a.length ? menit(median(a)!) : TDK) : '-'; }, { jenis: 'desimal' }),
    C('Rata-rata porsi elemen dicoba', 'Porsi tombol, isian, atau objek yang dicoba.', 'Dari peserta yang memakai.', c => { if (c.macam !== 'art' && c.macam !== 'html') return '-'; const a = c.macam === 'art' ? punyaArt(c.k).filter(q => q.aktif).map(q => [q.objek, maksObjek(c.k)]) : punyaHtml(c.k).map(q => [q.objek, q.total]); const y = a.filter(z => z[1]); return y.length ? jumlah(y, z => Math.min(1, z[0] / z[1])) / y.length : 'Jumlah elemen tidak diketahui'; }, { jenis: 'persen' }),
  ];

  const S = (n: string, a: string, c: string, isi: (s: SoalHasil) => Sel, lain: Partial<Kolom<SoalHasil>> = {}) => K<SoalHasil>(n, a, c, isi, lain);
  const opsi = (s: SoalHasil, i: number) => `${huruf(i)}. ${s.peta?.opsi[i] ?? 'teks tidak tersedia'}`;
  const salahTop = (s: SoalHasil) => [...s.pilihan].filter(([i]) => (s.peta ? i !== s.peta.benar : true)).sort((a, z) => z[1] - a[1])[0];
  /* Tanpa draft, kunci jawabannya disimpulkan dari rekaman: pilihan yang ditandai benar. */
  const kunciRekam = new Map(kohort.filter(r => (r.jenis === 'quiz_answer' || r.jenis === 'kc_answer') && r.p.benar === true).map(r => [`${r.jenis === 'quiz_answer' ? 'Kuis' : 'Latihan'}~${r.p.section ?? r.p.block}~${r.p.soal}`, r.p.dipilih as number]));
  const pengecoh = (s: SoalHasil) => { const kunci = s.peta?.benar ?? kunciRekam.get(`${s.jenis}~${s.kunci}`); return kunci === undefined ? salahTop(s) : [...s.pilihan].filter(([i]) => i !== kunci).sort((a, z) => z[1] - a[1])[0]; };
  const orangId = new Map(orang.map(o => [o.id, o]));
  const menurutBaca = (s: SoalHasil, cepat: boolean): Sel => {
    if (s.slide === null) return 'Halaman penjelas belum ditandai';
    const k = `slide-${s.slide}`, a = [...s.pertama].filter(([id]) => { const o = orangId.get(id); return o?.wajar.has(k) && o.cepat!.includes(k) === cepat; });
    return a.length ? `${a.filter(([, ok]) => ok).length} dari ${a.length}` : cfgKohort.length && !layar.get(k)?.cepatN ? TDK : '0 dari 0';
  };
  const kondisiSoal = [
    S('Jenis', 'Kuis di akhir bagian, atau latihan di tengah materi.', '-', s => s.jenis, { lebar: 10 }), S('Tempat', 'Kuis atau halaman tempat soal ini.', '-', s => (s.jenis === 'Kuis' ? nama(`quiz-${s.section}`) : namaSlide(s.slide)), { lebar: 34 }),
    S('Nomor soal', 'Nomor di kuis atau latihannya.', '-', s => s.nomor), S('Soal', 'Teks soal.', 'Dari draft. Rekaman hanya menyimpan nomornya.', teksSoal, { lebar: 50 }),
    S('Dijelaskan di halaman', 'Halaman yang menjelaskan jawabannya.', 'Latihan: halamannya sendiri. Kuis: ditandai penyusun di tab Kuis.', s => (s.slide !== null ? namaSlide(s.slide) : 'Belum ditandai penyusun'), { lebar: 34 }),
    S('Peserta yang menjawab', 'Menjawab soal ini.', 'Peserta berbeda.', s => s.menjawab), S('Benar pada jawaban pertama', 'Langsung benar.', 'Percobaan ulang tidak dihitung.', s => s.benar),
    S('Persen benar', 'Porsi yang langsung benar.', 'Dibagi yang menjawab.', s => (s.menjawab ? s.benar / s.menjawab : BLM), { jenis: 'persen' }),
    S('Jawaban benar', 'Kunci jawaban.', 'Dari draft.', s => (s.peta ? opsi(s, s.peta.benar) : TANPA), { lebar: 34 }),
    S('Pilihan salah terbanyak', 'Salah paham yang paling umum.', 'Dari jawaban pertama.', s => (pengecoh(s) ? opsi(s, pengecoh(s)[0]) : 'Tidak ada'), { lebar: 34 }), S('Peserta yang memilihnya', 'Memilih jawaban salah itu.', 'Dari jawaban pertama.', s => pengecoh(s)?.[1] || 0),
    S('Sebaran pilihan', 'Berapa peserta memilih tiap jawaban.', 'Dari jawaban pertama.', s => Array.from({ length: Math.max(s.peta?.opsi.length || 0, ...[...s.pilihan.keys()].map(x => x + 1)) }, (_, i) => `${huruf(i)}: ${s.pilihan.get(i) || 0}`).join('; ') || BLM, { lebar: 24 }),
    S('Benar, dari yang membaca wajar', 'Yang benar di antara peserta yang membaca halaman penjelasnya dengan waktu wajar.', perluMin, s => menurutBaca(s, false), { lebar: 20 }), S('Benar, dari yang membaca terlalu cepat', 'Yang benar di antara peserta yang membaca halaman penjelasnya terlalu cepat.', perluMin, s => menurutBaca(s, true), { lebar: 20 }),
  ];

  // ---------------------------------------------------------------- fitur
  const butuhBaru = 'Modulnya di-export sebelum fitur ini direkam.';
  const nOrang = orang.length;
  type Fitur = { nama: string; jumlah: Sel; rekam: string; pakai: Sel; persen: Sel; ringkas: string };
  const F = (nama: string, jumlahAda: Sel, terekam: boolean | string, pakai: (o: Orang) => boolean, ringkas: () => string): Fitur => {
    const n = orang.filter(pakai).length;
    return terekam === false ? { nama, jumlah: jumlahAda, rekam: 'Tidak direkam', pakai: TDK, persen: TDK, ringkas: butuhBaru }
      : { nama, jumlah: jumlahAda, rekam: terekam === true ? 'Direkam' : terekam, pakai: n, persen: nOrang ? n / nOrang : 0, ringkas: n ? ringkas() : 'Belum ada peserta yang memakainya.' };
  };
  const rata = (f: (o: Orang) => number, semuaOrang: Orang[]) => String(satu(jumlah(semuaOrang, f) / Math.max(1, semuaOrang.length))).replace('.', ',');
  const pemakai = (f: (o: Orang) => boolean) => orang.filter(f);
  const videoButa = video.filter(([k, x]) => takTerekam({ k, x, macam: 'video' })).length, videoRekam = video.length - videoButa;
  const refleksiAda = maksCfg('total_refleksi') || new Set([...tanya.keys()].map(k => k.split('~')[0])).size || [...(peta?.halaman.values() || [])].filter(x => x.teknik.includes('Refleksi')).length;
  const refleksiRekam = orang.some(o => o.refl.length || 'total_refleksi' in o.cfg);
  const buka = (o: Orang) => slideSemua.filter(k => o.ms.has(k)).length;
  const fitur: Fitur[] = [
    F('Halaman materi', totalSlide, true, o => buka(o) > 0, () => `Rata-rata ${rata(buka, orang)} dari ${totalSlide} halaman dibuka. ${orang.filter(o => o.tuntas !== null).length} dari ${nOrang} peserta sampai halaman terakhir.`),
    ...(menu.length ? [F('Menu interaktif', nMenu, true, o => o.klik.size > 0, () => `Pemakainya membuka rata-rata ${rata(o => o.klik.size, pemakai(o => o.klik.size > 0))} dari ${nMenu} butir.`)] : []),
    ...(video.length ? [F('Video', video.length, videoRekam === 0 ? false : videoButa ? `Sebagian: ${videoButa} video di HTML bebas tidak direkam` : true, o => o.vid.size > 0,
      () => `Pemakainya memutar rata-rata ${rata(o => o.vid.size, pemakai(o => o.vid.size > 0))} dari ${videoRekam} video, dan ${rata(o => [...o.vid.values()].filter(v => v.maks >= 95).length, pemakai(o => o.vid.size > 0))} di antaranya sampai akhir.`)] : []),
    ...(art.length ? [F('Konten Articulate', nArt, true, o => o.artikel.size > 0, () => `Pemakainya menyelesaikan rata-rata ${rata(o => [...o.artikel.values()].filter(a => a.selesai !== null).length, pemakai(o => o.artikel.size > 0))} dari ${nArt} konten.`)] : []),
    ...(html.length ? [F('Konten HTML bebas', nHtml, orang.some(o => o.baru || o.htm.size), o => o.htm.size > 0, () => `Pemakainya membuka rata-rata ${rata(o => o.htm.size, pemakai(o => o.htm.size > 0))} dari ${nHtml} konten, rata-rata ${rata(o => jumlah([...o.htm.values()], q => q.ms) / 60000, pemakai(o => o.htm.size > 0))} menit tampil.`)] : []),
    ...(secKuis.length ? [F('Kuis', secKuis.length, true, o => o.kuis.size > 0, () => `Pemakainya mengerjakan rata-rata ${rata(o => o.kuis.size, pemakai(o => o.kuis.size > 0))} dari ${secKuis.length} kuis, nilai terbaik rata-rata ${rata(o => Number(rataKuis(o)), pemakai(o => o.kuis.size > 0))}.`)] : []),
    ...(nKc ? [F('Latihan singkat', nKc, true, o => o.kcJawab.size > 0, () => `Pemakainya menjawab rata-rata ${rata(o => o.kcJawab.size, pemakai(o => o.kcJawab.size > 0))} dari ${nKc} soal.`)] : []),
    ...(refleksiAda ? [F('Refleksi', refleksiAda, refleksiRekam, o => o.refl.length > 0, () => `${orang.filter(o => o.refl.length).length} dari ${nOrang} peserta mengirim refleksi.`)] : []),
    ...(orang.some(o => o.catatan.length) ? [F('Catatan bersama', '-', true, o => o.catatan.length > 0, () => `${jumlah(orang, o => o.catatan.length)} catatan ditulis.`)] : []),
  ];
  const FT = (n: string, a: string, c: string, isi: (x: Fitur) => Sel, lain: Partial<Kolom<Fitur>> = {}) => K<Fitur>(n, a, c, isi, lain);
  const kolomFitur = [
    FT('Fitur', 'Fitur yang ada di modul ini.', 'Dari rekaman dan draft. Fitur yang tidak ada di modul tidak ditulis.', x => x.nama, { lebar: 22 }), FT('Jumlah di modul', 'Banyaknya di modul ini.', 'Dari rekaman atau draft.', x => x.jumlah),
    FT('Direkam', 'Apakah modulnya merekam fitur ini.', 'Tidak direkam bukan berarti peserta tidak memakainya.', x => x.rekam, { lebar: 24 }), FT('Peserta yang memakai', 'Pernah membuka, memutar, atau mengerjakan.', 'Peserta berbeda.', x => x.pakai),
    FT('Persen peserta', 'Dari seluruh peserta.', `Dibagi ${nOrang} peserta.`, x => x.persen, { jenis: 'persen' }), FT('Aktivitas peserta', 'Ringkasan pemakaiannya.', 'Rata-rata dihitung dari peserta yang memakai.', x => x.ringkas, { lebar: 80 }),
  ];

  // ---------------------------------------------------------------- rakit
  const arti: Sel[][] = [];
  /** Kolom yang tidak direkam modulnya, per lembar yang tetap tampil. */
  const takDirekam = new Map<string, Set<string>>();
  /* `inti` kolom pertama selalu tampil. Kolom lain dibuang kalau tidak ada satu
     baris pun yang berisi rekaman. null = lembarnya sendiri tidak ada isinya. */
  const buat = <T,>(name: string, semuaKolom: Kolom<T>[], data: T[], bekukan: number, inti: number, nolTampil = false): XlsxSheet | null => {
    const kolom = semuaKolom.filter((c, i) => {
      if (i < inti) return true;
      const v = data.map(c.isi);
      if (v.some(x => (typeof x === 'number' ? Number.isFinite(x) && (x !== 0 || nolTampil || c.nolPenting) : !KOSONG.has(x)))) return true;
      if (v.includes(TDK) && v.every(x => x === TDK || x === '-')) (takDirekam.get(name) || takDirekam.set(name, new Set()).get(name)!).add(c.sejenis || c.nama);
      return false;
    });
    if (!data.length || kolom.length <= inti) { takDirekam.delete(name); return null; }
    const dipakai = new Map<string, number>(), sudah = new Set<string>();
    let selang = false;
    const warna = kolom.map((c, i) => { if (i && c.grup !== kolom[i - 1].grup) selang = !selang; return selang; });
    // Dua kolom berjudul sama membuat AI hanya membaca salah satunya.
    const judul = kolom.map(c => { const n = (dipakai.get(c.nama) || 0) + 1; dipakai.set(c.nama, n); return n > 1 ? `${c.nama} (${n})` : c.nama; });
    for (const c of kolom) { const n = c.sejenis || c.nama; if (!sudah.has(n)) { sudah.add(n); arti.push([name, n, c.arti, c.hitung]); } }
    return { name, bekukan, rows: [judul, ...data.map(x => kolom.map(c => { const v = c.isi(x); return typeof v === 'number' ? (Number.isFinite(v) ? v : TDK) : potong(v, 32000); }))],
      widths: kolom.map(c => c.lebar ?? 12), jenis: kolom.map(c => c.jenis ?? 'bulat'), selang: warna };
  };
  const lembar = [
    buat('Ringkasan', ringkasan, orang, 3, 3, true), buat('Fitur Modul', kolomFitur, fitur, 1, 5, true),
    buat('Kunjungan & Nilai', kunjungan, orang, 3, 4), buat('Halaman', halaman, orang, 3, 4),
    buat('Menu Interaktif', lbMenu, orang, 3, 4), buat('Video', lbVideo, orang, 3, 4),
    buat('Articulate & HTML', lbArt, orang, 3, 4), buat('Kuis & Latihan', lbKuis, orang, 3, 4),
    buat('Refleksi & Catatan', lbRefl, orang, 3, 4), buat('Perlu Ditinjau', lbTinjau, orang.filter(o => tinjau(o) === 'Ya'), 3, 4),
    buat('Kondisi Modul', kondisiModul, urut.map((k, i) => ({ k, i })), 2, 6),
    buat('Kondisi Konten', kondisiKonten, konten.filter(c => !takTerekam(c)), 3, 5), buat('Kondisi Soal', kondisiSoal, soal, 4, 7),
  ].filter(ada);

  const catatan: string[] = [...(peta?.peringatan || [])];
  if (!peta) catatan.push('Draft modul tidak ditemukan atau sudah bukan modul yang sama, jadi teknik penjelasan, nama butir, dan teks soal tidak tersedia.');
  else catatan.push('Nama butir, teks soal, dan teknik penjelasan diambil dari draft modul di MODULA. Kalau draft diubah sesudah modul di-export, sebagian bisa berbeda dari yang dilihat peserta.');
  if (orang.length > N) catatan.push(`${orang.length - N} peserta hanya mengerjakan versi modul sebelum versi final. Mereka ada di lembar per peserta, tetapi tidak dihitung di lembar Kondisi.`);
  if (!h.adaNilaiLengkap) catatan.push('Modul ini di-export sebelum 21 Des 2026, jadi waktu baca wajar dan membaca terlalu cepat tidak direkam.');
  const buta = video.filter(([k]) => (tonton.get(k)?.length || 0) > 0 && !utuhTahu(k));
  if (buta.length) catatan.push(`Lompatan dan kecepatan putar tidak direkam (atau jenis videonya tidak diketahui) pada: ${buta.map(([, x]) => sebut(x)).join('; ')}. Jangan dibaca sebagai "tidak ada yang melompati".`);
  if (b.terpotong) catatan.push('PERINGATAN: data terpotong karena melewati batas tarikan. Angkanya tidak lengkap.');
  if (takDirekam.size) catatan.push(`Tidak ditampilkan karena modul ini tidak merekamnya. ${[...takDirekam].map(([l, k]) => `${l}: ${[...k].join(', ')}`).join('. ')}.`);
  const baca: [string, string][] = [
    ['Tentang berkas ini', `Aktivitas peserta modul "${b.judul}". ${orang.length} peserta. Akun uji sudah dikeluarkan.`],
    ['Lembar per peserta', 'Ringkasan sampai Perlu Ditinjau: satu baris per peserta.'],
    ['Yang ditampilkan', 'Hanya yang ada rekamannya. Kolom atau lembar yang tidak muncul berarti 0 atau belum dilakukan oleh semua peserta, atau tidak direkam. Lihat lembar Fitur Modul dan catatan di bawah.'],
    ['Lembar Kondisi', `Satu baris per halaman, konten, atau soal, dari ${N} peserta. Mulai dari sini untuk mengevaluasi modul.`],
    ['Angka 0', 'Terekam, dan jumlahnya memang nol.'], ['Belum dikerjakan, Belum dibuka, Belum selesai', 'Terekam, tetapi peserta belum melakukannya.'],
    ['Tidak direkam', 'Modulnya belum merekam bagian itu. Jangan dibaca sebagai peserta yang malas.'], ['Tidak diketahui', 'Butuh draft modul yang cocok.'],
    ...catatan.map((c, i) => [`Catatan ${i + 1}`, c] as [string, string]),
  ];
  lembar.push({ name: 'Arti Kolom', bekukan: 2, widths: [20, 46, 70, 70], rows: [['Lembar', 'Nama kolom', 'Artinya', 'Cara menghitung'], ...baca.map(([a, c]) => ['Semua lembar', a, c, '-']), ...arti] });
  return { lembar, soal, catatan };
}

/** Satu lembar sebagai CSV yang terbaca orang, untuk ditanam di Paket untuk AI. */
export function lembarKeCsv(l: XlsxSheet): string {
  const tulis = (v: Sel, i: number, kepala: boolean) => {
    const j = kepala ? undefined : l.jenis?.[i];
    const t = typeof v !== 'number' ? v : j === 'persen' ? `${Math.round(v * 100)}%` : j === 'waktu' ? new Date(Math.round((v - 25569) * 86400) * 1000).toISOString().slice(0, 16).replace('T', ' ') : String(v);
    return `"${t.replace(/"/g, '""')}"`;
  };
  return l.rows.map((r, n) => r.map((v, i) => tulis(v, i, n === 0)).join(',')).join('\n');
}
