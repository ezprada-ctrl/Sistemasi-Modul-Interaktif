/* Peta isi modul: menerjemahkan kode di rekaman (id blok, nomor soal) jadi nama
   yang dikenal penyusun, plus teknik penjelasan tiap halaman.

   Sumbernya DRAFT modul, bukan rekaman. Karena itu modul yang pelatihannya
   sudah selesai tetap bisa diberi nama tanpa export ulang. Risikonya: draft
   bisa sudah berubah sejak modulnya di-export. cocokkanPeta() membandingkannya
   dengan rekaman dan membuang bagian yang jelas tidak sama. */
import type { Block, ModuleData } from './types';

type Baris = Record<string, any>;

export interface HalamanPeta { nomor: number; id: string; judul: string; section: string; teknik: string[]; isi: string; kata: number; cocok: boolean }
export interface KontenPeta { slide: number; jenis: string; nama: string }
export interface SoalPeta { soal: string; opsi: string[]; benar: number; penjelasan: string; slide: number | null; ditandai: boolean }
export interface PetaModul {
  judul: string; adaSampul: boolean;
  section: Map<string, string>;
  halaman: Map<number, HalamanPeta>;
  /** kunci = jenis|id|idx, sama dengan butirKunci di paketHitung.ts */
  menu: Map<string, KontenPeta>;
  video: Map<string, KontenPeta & { unggahan: boolean }>;
  articulate: Map<string, KontenPeta>;
  html: Map<string, KontenPeta>;
  /** kunci = section~nomor */
  kuis: Map<string, SoalPeta>;
  /** kunci = blok~nomor */
  latihan: Map<string, SoalPeta>;
  peringatan: string[];
}

const ENTITAS: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': "'", mdash: '—', ndash: '–', hellip: '…' };
export const polos = (s: unknown): string => String(s ?? '')
  .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&(#39|[a-z]+);/gi, (m, k) => ENTITAS[k.toLowerCase()] ?? m).replace(/\s+/g, ' ').trim();

const TEKNIK: Partial<Record<Block['type'], string>> = {
  card: 'Teks penjelasan', callout: 'Catatan penting', definition: 'Definisi', pullquote: 'Kutipan', ticklist: 'Daftar poin',
  accordion: 'Kartu lipat', tabs: 'Tab', timeline: 'Linimasa', dtable: 'Tabel', flow: 'Diagram alur', image: 'Gambar',
  modal: 'Jendela penjelasan', knowledge: 'Latihan singkat', articulate: 'Konten Articulate', reflection: 'Refleksi',
};
const RE_VIDEO_HTML = /<iframe\b[^>]*youtube(?:-nocookie)?\.com\/embed\/[^>]*>|<video\b[^>]*>/gi;

function teksBlok(b: Block): string[] {
  return [
    b.heading, b.badge, b.tag, b.pill, b.text, b.bodyHtml, ...(b.items || []),
    ...(b.accItems || []).flatMap(x => [x.h, x.b]), ...(b.tabItems || []).flatMap(x => [x.label, x.content]),
    ...(b.tlItems || []).flatMap(x => [x.time, x.title, x.desc]), ...(b.headers || []), ...(b.rows || []).flat(),
    ...(b.steps || []).flatMap(x => [x.title, x.detail]), b.caption, b.raw, ...(b.reflItems || []).map(x => x.q),
  ].map(polos).filter(Boolean);
}

export function petaDariDraft(m: ModuleData): PetaModul {
  const p: PetaModul = {
    judul: m.title, adaSampul: !m.hideCover, section: new Map((m.sections || []).map(s => [s.id, polos(s.title)])), halaman: new Map(),
    menu: new Map(), video: new Map(), articulate: new Map(), html: new Map(), kuis: new Map(), latihan: new Map(), peringatan: [],
  };
  const nomorDariId = new Map((m.slides || []).map(s => [s.id, s.number]));
  for (const s of m.slides || []) {
    const teknik = new Set<string>(), teks = [polos(s.title), polos(s.subtitle)];
    const isi = (slide: number, jenis: string, nama: string): KontenPeta => ({ slide, jenis, nama: polos(nama) || jenis });
    const telusuri = (blocks: Block[] | undefined, puncak: boolean) => {
      for (const b of blocks || []) {
        teks.push(...teksBlok(b));
        if (TEKNIK[b.type]) teknik.add(TEKNIK[b.type]!);
        if (b.type === 'accordion') (b.accItems || []).forEach((x, i) => p.menu.set(`accordion|${b.id}-${i}|`, isi(s.number, 'Kartu lipat', x.h)));
        // Tab & langkah pertama tampil sejak awal, jadi tidak dihitung sebagai butir.
        if (b.type === 'tabs') (b.tabItems || []).forEach((x, i) => { if (i) p.menu.set(`tabs|${b.id}|${i}`, isi(s.number, 'Tab', x.label)); });
        if (b.type === 'flow') (b.steps || []).forEach((x, i) => { if (i && (x.detail || '').trim()) p.menu.set(`flow|${b.id}|${i}`, isi(s.number, 'Langkah alur', x.title)); });
        if (b.type === 'modal') p.menu.set(`modal|${b.id}|`, isi(s.number, 'Jendela penjelasan', b.heading || 'Info Tambahan'));
        if (b.type === 'media') {
          const unggahan = (b.mediaSource || 'video') === 'video';
          const jenis = unggahan ? 'Video unggahan' : b.mediaSource === 'youtube' ? 'Video YouTube' : 'Instagram';
          teknik.add(jenis);
          if (b.mediaSource !== 'instagram' && (unggahan ? b.src : b.embedUrl)) p.video.set(b.id, { ...isi(s.number, jenis, b.caption || s.title), unggahan });
        }
        if (b.type === 'articulate') p.articulate.set(b.id, isi(s.number, 'Articulate', (b.artName || s.title).replace(/\.zip$/i, '')));
        if (b.type === 'html' && (b.raw || '').trim()) {
          const video = (b.raw!.match(RE_VIDEO_HTML) || []).filter(t => !(/^<video/i.test(t) && /\bautoplay\b/i.test(t) && /\bmuted\b/i.test(t) && /\bloop\b/i.test(t)));
          video.forEach((_, i) => p.video.set(`${b.id}-v${i + 1}`, { ...isi(s.number, 'Video di HTML bebas', s.title), unggahan: false }));
          if (video.length) teknik.add('Video di HTML bebas');
          teknik.add(/<(input|button|select|textarea)\b|onclick\s*=/i.test(b.raw!) ? 'HTML bebas interaktif' : 'HTML bebas');
          p.html.set(b.id, isi(s.number, 'HTML bebas', s.title));
        }
        if (b.type === 'knowledge' && puncak) (b.kcItems || []).filter(x => x.opts?.length).forEach((x, i) => p.latihan.set(`${b.id}~${i + 1}`, {
          soal: polos(x.q), opsi: x.opts.map(polos), benar: x.correct, slide: s.number, ditandai: true,
          penjelasan: polos(x.feedbackMode === 'perOption' ? x.optFeedback?.[x.correct] : x.feedbackCorrect || x.feedback),
        }));
        if (b.type === 'grid' || (b.type === 'modal' && b.modalMode === 'blok')) telusuri(b.blocks, false);
      }
    };
    telusuri(s.blocks, true);
    if (s.audioSrc) teknik.add('Narasi suara');
    const gabung = teks.filter(Boolean).join(' · ');
    p.halaman.set(s.number, {
      nomor: s.number, id: s.id, judul: polos(s.title), section: s.sectionId, teknik: [...teknik], isi: gabung,
      kata: gabung.split(/\s+/).filter(x => x && x !== '·').length, cocok: true,
    });
  }
  for (const [sec, daftar] of Object.entries(m.quizzes || {})) (daftar || []).forEach((q, i) => {
    const slide = q.dijelaskanDi ? nomorDariId.get(q.dijelaskanDi) ?? null : null;
    p.kuis.set(`${sec}~${i + 1}`, { soal: polos(q.q), opsi: (q.opts || []).map(polos), benar: q.correct, penjelasan: polos(q.explain), slide, ditandai: slide != null });
  });
  return p;
}

/** Bandingkan peta dengan rekaman. null = draftnya bukan (lagi) modul yang direkam. */
export function cocokkanPeta(asal: PetaModul, judulRekaman: Map<number, string>, jawaban: { jenis: 'kuis' | 'latihan'; kunci: string; dipilih: unknown; benar: boolean }[]): PetaModul | null {
  const p: PetaModul = { ...asal, halaman: new Map(asal.halaman), kuis: new Map(asal.kuis), latihan: new Map(asal.latihan), peringatan: [] };
  const beda = [...judulRekaman].filter(([n, j]) => p.halaman.get(n)?.judul !== polos(j)).map(([n]) => n);
  if (judulRekaman.size && beda.length > judulRekaman.size / 2) return null;
  for (const n of beda) { const h = p.halaman.get(n); if (h) p.halaman.set(n, { ...h, cocok: false }); }
  if (beda.length) p.peringatan.push(`Judul halaman ${beda.sort((a, b) => a - b).join(', ')} di draft berbeda dari yang direkam, jadi teknik dan isinya tidak ditampilkan.`);
  /* Kunci jawaban di draft bertentangan dengan rekaman = soalnya sudah diubah
     atau dipindah. Menampilkan teksnya akan menuduh soal yang salah. */
  const rusak = new Set<string>();
  for (const j of jawaban) {
    const s = p[j.jenis].get(j.kunci);
    if (s && typeof j.dipilih === 'number' && (j.dipilih === s.benar) !== j.benar) rusak.add(`${j.jenis} ${j.kunci}`);
  }
  for (const r of rusak) { const [jenis, ...k] = r.split(' '); p[jenis as 'kuis' | 'latihan'].delete(k.join(' ')); }
  if (rusak.size) p.peringatan.push(`${rusak.size} soal di draft tidak cocok dengan jawaban yang direkam, jadi teks soalnya tidak ditampilkan.`);
  return p;
}

export const barisJawaban = (d: Baris[]) => d.filter(r => r.jenis === 'quiz_answer' || r.jenis === 'kc_answer').map(r => ({
  jenis: (r.jenis === 'quiz_answer' ? 'kuis' : 'latihan') as 'kuis' | 'latihan',
  kunci: `${r.p.section ?? r.p.block}~${r.p.soal}`, dipilih: r.p.dipilih, benar: r.p.benar === true,
}));

const HURUF = (i: number) => String.fromCharCode(65 + i);
/** Bagian "Peta isi modul" di Paket untuk AI. Cuma fakta, tanpa penilaian. */
export function tulisPetaIsi(p: PetaModul): string {
  const aman = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s).replace(/`{3,}/g, "'''");
  const b: string[] = p.peringatan.map(x => `> ${x}`);
  const seksi = [...p.section.keys()];
  for (const h of [...p.halaman.values()].sort((x, y) => x.nomor - y.nomor)) {
    if (!h.cocok) { b.push(`### Halaman ${h.nomor}\n- Tidak ditampilkan: draftnya berbeda dari yang direkam.`); continue; }
    const punya = <T extends { slide: number | null }>(m: Map<string, T>) => [...m.values()].filter(x => x.slide === h.nomor);
    const soal = [...p.kuis].filter(([, s]) => s.slide === h.nomor).map(([k]) => { const i = k.lastIndexOf('~'); return `kuis bagian ${seksi.indexOf(k.slice(0, i)) + 1} soal ${k.slice(i + 1)}`; });
    const latihan = punya(p.latihan).length;
    b.push([`### Halaman ${h.nomor}: ${aman(h.judul, 160)}`,
      `- Bagian: ${p.section.get(h.section) || '-'}`,
      `- Teknik penjelasan: ${h.teknik.join('; ') || 'tidak ada blok'}`,
      `- Panjang teks: sekitar ${h.kata} kata`,
      ...(punya(p.menu).length ? [`- Butir menu: ${aman(punya(p.menu).map(x => `${x.jenis} "${x.nama}"`).join('; '), 700)}`] : []),
      ...(punya(p.video).length ? [`- Video: ${punya(p.video).map(x => `${x.jenis} "${aman(x.nama, 100)}"`).join('; ')}`] : []),
      ...(punya(p.articulate).length ? [`- Articulate: ${punya(p.articulate).map(x => `"${aman(x.nama, 100)}"`).join('; ')}`] : []),
      `- Soal yang ditandai penyusun dijelaskan di sini: ${[...soal, ...(latihan ? [`${latihan} soal latihan di halaman ini`] : [])].join('; ') || 'belum ada'}`,
      `- Isi ringkas: ${aman(h.isi, 700) || '-'}`].join('\n'));
  }
  const tulisSoal = (judul: string, s: SoalPeta) => `- **${judul}** ${aman(s.soal, 400)}\n  - Pilihan: ${s.opsi.map((o, i) => `${HURUF(i)}. ${aman(o, 160)}`).join(' | ')}\n  - Jawaban benar: ${HURUF(s.benar)}\n  - Dijelaskan di: ${s.slide !== null ? `halaman ${s.slide}` : 'belum ditandai penyusun'}${s.penjelasan ? `\n  - Penjelasan jawaban: ${aman(s.penjelasan, 300)}` : ''}`;
  const soal = [
    ...[...p.kuis].map(([k, s]) => { const i = k.lastIndexOf('~'), sec = k.slice(0, i); return tulisSoal(`Kuis bagian ${seksi.indexOf(sec) + 1} (kode ${sec}), soal ${k.slice(i + 1)}.`, s); }),
    ...[...p.latihan].map(([k, s]) => tulisSoal(`Latihan halaman ${s.slide} (kode ${k.slice(0, k.lastIndexOf('~'))}), soal ${k.slice(k.lastIndexOf('~') + 1)}.`, s)),
  ];
  if (soal.length) b.push('### Daftar soal', soal.join('\n'));
  return b.join('\n\n');
}
