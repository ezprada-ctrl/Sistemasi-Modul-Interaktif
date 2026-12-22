/* Hasil hitungan jadi untuk "Paket untuk AI" (dipakai paketAI.ts).

   KENAPA DIHITUNG DI SINI, padahal skripnya ikut ditanam di berkasnya: tidak
   semua chat AI bisa menjalankan Python, dan yang tidak bisa akan menebak
   angka dari ribuan baris data. Angka di sini sudah jadi sebelum berkasnya
   sampai ke AI mana pun.

   ATURANNYA HARUS SAMA dengan aktivitas_modul.py (v2.1): baris kembar dibuang,
   akun uji dikeluarkan, batas versi final, percobaan pertama untuk KC & kuis.
   Kalau skripnya diubah, ubah juga di sini, lalu jalankan
   `npm run cek-paket` (membandingkan keduanya pada data sintetis).

   Tanpa import runtime, supaya bisa dijalankan langsung oleh Node di uji. */

type Baris = Record<string, any>;

const NAMA_UJI = new Set(['contoh', 'budi santoso', 'endyram', 'endy ramdhani', 'end ram', 'ikram', 'sdds']);

export const namaUji = (nama: unknown) => NAMA_UJI.has(String(nama ?? '').trim().toLowerCase());
const nipJanggal = (id: string) => !/^\d{18}$/.test(id) || new Set(id).size <= 3;

/* Baris tanpa NIP: satu sesi dianggap satu orang, sama dengan cara Command
   Center menghitung peserta. Skripnya juga tidak tahan learner_id kosong. */
export const idBaris = (r: Baris): string => String(r.learner_id || '').trim() || `TANPA-NIP-${r.session_id}`;

const median = (a: number[]): number | null => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y), t = s.length >> 1;
  return s.length % 2 ? s[t] : (s[t - 1] + s[t]) / 2;
};
const terbanyak = <T,>(a: T[]): T | undefined => {
  const n = new Map<T, number>();
  for (const x of a) if (x !== null && x !== undefined) n.set(x, (n.get(x) || 0) + 1);
  let hasil: T | undefined, maks = 0;
  for (const [k, v] of n) if (v > maks) { hasil = k; maks = v; }
  return hasil;
};
const kelompok = <T,>(a: T[], kunci: (x: T) => string): Map<string, T[]> => {
  const m = new Map<string, T[]>();
  for (const x of a) { const k = kunci(x); const g = m.get(k); if (g) g.push(x); else m.set(k, [x]); }
  return m;
};
const unik = <T,>(a: T[]) => new Set(a).size;

/* Urutan layar: sampul, slide menaik, kuis sesudah slide terakhir section-nya, ringkasan. */
function urutLayar(kunci: string[], section: Map<string, string>): string[] {
  const maks = new Map<string, number>();
  for (const k of kunci) {
    if (!k.startsWith('slide-')) continue;
    const s = section.get(k) ?? '', n = parseInt(k.slice(6), 10);
    if (n > (maks.get(s) || 0)) maks.set(s, n);
  }
  const bobot = (k: string): [number, number, number] => {
    if (k === 'hero') return [0, 0, 0];
    if (k === 'summary') return [2, 0, 0];
    if (k.startsWith('quiz-')) return [1, maks.get(k.slice(5)) ?? 1e5, 1];
    const n = parseInt(k.split('-')[1], 10);
    return [1, Number.isNaN(n) ? 1e6 : n, 0];
  };
  return [...kunci].sort((a, b) => {
    const x = bobot(a), y = bobot(b);
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  });
}

export function hitung(mentah: Baris[]) {
  // ---- kebersihan
  const lihat = new Set<string>();
  let kembar = 0;
  let raw = mentah.filter(r => {
    const k = JSON.stringify([r.session_id, r.event_type, r.client_ts, r.payload]);
    if (lihat.has(k)) { kembar++; return false; }
    lihat.add(k);
    return true;
  }).map(r => ({
    sid: r.session_id as string, id: idBaris(r), nama: r.learner_name as string | null,
    jenis: r.event_type as string, t: Date.parse(r.client_ts), urut: Number(r.id) || 0,
    p: (r.payload || {}) as Baris,
  }));
  const sesiUji = new Set(raw.filter(r => r.jenis === 'dev_mode' || r.jenis === 'tandai_uji').map(r => r.sid));
  raw = raw.filter(r => r.jenis !== 'preflight' && !sesiUji.has(r.sid))
    .sort((a, b) => a.t - b.t || a.urut - b.urut);

  // ---- akun uji: dikenali dari nama, dibuang per NIP
  const uji = new Set(raw.filter(r => namaUji(r.nama)).map(r => r.id));
  let d = raw.filter(r => !uji.has(r.id));
  const kandidat = [...new Map(d.filter(r => nipJanggal(r.id)).map(r => [r.id, r.nama || ''])).entries()]
    .map(([id, nama]) => ({ id, nama }));

  // ---- batas versi final (aturan jangkar, sama dengan skrip)
  const svSemua = raw.filter(r => r.jenis === 'slide_view');
  const svNyata = svSemua.filter(r => !uji.has(r.id));
  const label = new Map([...kelompok(svNyata.filter(r => r.p.key), r => r.p.key)]
    .map(([k, g]) => [k, terbanyak(g.map(r => r.p.label)) ?? '']));
  const ssSemua = raw.filter(r => r.jenis === 'session_start');
  const ssNyata = ssSemua.filter(r => !uji.has(r.id));
  const meta = (k: string) => terbanyak(ssNyata.map(r => r.p[k]));
  const totalSlide = meta('total_slide');
  const jangkar = ssNyata.find(r => r.p.total_slide === totalSlide)?.t;
  let batas: number | null = null, sebelumBatas = 0, statusBatas = 'tidak ada batas';
  if (jangkar !== undefined) {
    const beda = [
      ...svSemua.filter(r => r.t < jangkar && label.has(r.p.key) && r.p.label !== label.get(r.p.key)),
      ...ssSemua.filter(r => r.t < jangkar && r.p.total_slide != null && r.p.total_slide !== totalSlide),
    ].map(r => r.t);
    if (beda.length) batas = beda.reduce((a, b) => Math.max(a, b));
  }
  if (batas !== null) {
    const mulai = new Map<string, number>();
    for (const r of d) if (!mulai.has(r.sid)) mulai.set(r.sid, r.t);
    const lama = new Set([...mulai].filter(([, t]) => t <= batas!).map(([s]) => s));
    sebelumBatas = unik(d.filter(r => lama.has(r.sid)).map(r => r.id));
    if (sebelumBatas > 0.05 * unik(d.map(r => r.id))) {
      statusBatas = 'TIDAK diterapkan (terdampak lebih dari 5% peserta, perlu keputusan penyusun)';
    } else {
      d = d.filter(r => !lama.has(r.sid));
      statusBatas = 'diterapkan';
    }
  }

  const ev = (jenis: string) => d.filter(r => r.jenis === jenis);
  const peserta = [...new Set(d.map(r => r.id))];
  const N = peserta.length;
  const sesiPer = new Map([...kelompok(d, r => r.id)].map(([k, g]) => [k, unik(g.map(r => r.sid))]));

  // ---- jalur layar
  const sv = ev('slide_view').filter(r => r.p.key);
  const section = new Map([...kelompok(sv, r => r.p.key)].map(([k, g]) => [k, terbanyak(g.map(r => r.p.section)) ?? '']));
  const jalur = urutLayar([...section.keys()], section);
  const posisi = new Map(jalur.map((k, i) => [k, i + 1]));
  const dibuka = new Map([...kelompok(sv, r => r.id)].map(([k, g]) => [k, new Set(g.map(r => posisi.get(r.p.key)!))]));
  const tertinggi = new Map([...dibuka].map(([k, s]) => [k, Math.max(...s)]));
  const terpapar = (slide: unknown): number | null => {
    const n = posisi.get(`slide-${slide}`);
    return n === undefined ? null : [...dibuka.values()].filter(s => s.has(n)).length;
  };
  const layar = jalur.map(k => {
    const n = posisi.get(k)!, kunjungan = sv.filter(r => r.p.key === k);
    const per = [...kelompok(kunjungan, r => r.id).values()];
    const detik = per.map(g => g.reduce((a, r) => a + (Number(r.p.ms) || 0), 0) / 1000);
    /* Baca cepat dari waktu baca wajar (payload `min`, export >= 21 Des 2026).
       BUKAN dari kolom ditandai_cepat: kolom itu cuma terisi kalau peringatan
       baca cepat muncul, dan itu hanya terjadi sebelum kuis section. */
    const wajar = per.map((g, i) => {
      const m = g.map(r => r.p.min).filter(x => x != null).pop();
      return m == null ? null : detik[i] * 1000 < 0.5 * m;
    }).filter(x => x !== null);
    return {
      kunci: k, label: label.get(k) || k, peserta: per.length,
      berhenti: [...tertinggi.values()].filter(x => x === n).length,
      median: median(detik), le5: detik.filter(x => x <= 5).length, le10: detik.filter(x => x <= 10).length,
      kunjungan: per.length ? kunjungan.length / per.length : 0,
      cepat: wajar.filter(Boolean).length, cepatN: wajar.length,
    };
  });
  const semuaLayar = new Set([...dibuka].filter(([, s]) => s.size === jalur.length).map(([k]) => k));
  const sampaiAkhir = [...dibuka.values()].filter(s => s.has(jalur.length)).length;

  // ---- video: terbaik per peserta x blok
  const blokVideo = [...kelompok(ev('video_progress').filter(r => r.p.block), r => r.p.block)].sort();
  const penuhVideo = new Map<string, number>();
  const video = blokVideo.map(([blok, g]) => {
    const per = [...kelompok(g, r => r.id)].map(([id, x]) => {
      const maks = Math.max(...x.map(r => Number(r.p.persen) || 0));
      const lompat = x.some(r => r.p.skip), cepat = x.some(r => r.p.rate != null);
      if (maks >= 100) penuhVideo.set(id, (penuhVideo.get(id) || 0) + 1);
      /* lompat & ulang kumulatif per sesi: ambil yang terpanjang/terbesar per
         sesi, lalu jumlahkan antarsesi (sama dengan server). */
      const sesi = [...kelompok(x, r => r.sid).values()];
      return {
        maks, lompat, cepat, bersih: maks >= 100 && !lompat && !cepat,
        ulang: sesi.reduce((a, s) => a + Math.max(...s.map(r => Number(r.p.ulang) || 0)), 0),
        titik: sesi.flatMap(s => s.map(r => (r.p.lompat || []) as string[]).reduce((a, b) => (b.length > a.length ? b : a), [])),
      };
    });
    const slide = g[0].p.slide;
    const hitungTitik = new Map<string, number>();
    for (const x of per) for (const k of menitTerlompat(x.titik)) hitungTitik.set(k, (hitungTitik.get(k) || 0) + 1);
    return {
      blok, slide, terpapar: terpapar(slide), mulai: per.length,
      p100: per.filter(x => x.maks >= 100).length, lompat: per.filter(x => x.lompat).length,
      dipercepat: per.filter(x => x.cepat).length, bersih: per.filter(x => x.bersih).length,
      ulang: per.filter(x => x.ulang > 0).length,
      titik: [...hitungTitik].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3),
    };
  });
  const nVideo = Math.max(Number(meta('total_video')) || 0, blokVideo.length);

  // ---- butir interaktif (tab & alur ke-0 tampil dari awal, jadi tidak dihitung)
  const butirKunci = (p: Baris) => `${p.jenis}|${p.id}|${p.idx ?? ''}`;
  const ia = ev('interaction').filter(r => !((r.p.jenis === 'tabs' || r.p.jenis === 'flow') && !r.p.idx));
  const butir = [...kelompok(ia, r => `${r.p.slide}~${butirKunci(r.p)}`).values()].map(g => ({
    slide: g[0].p.slide, jenis: g[0].p.jenis as string, butir: butirKunci(g[0].p),
    terpapar: terpapar(g[0].p.slide), membuka: unik(g.map(r => r.id)),
  })).sort((a, b) => (a.slide ?? 0) - (b.slide ?? 0) || a.butir.localeCompare(b.butir));
  const butirPer = new Map([...kelompok(ia, r => r.id)].map(([k, g]) => [k, unik(g.map(r => butirKunci(r.p)))]));
  const nButir = Math.max(Number(meta('total_interaktif')) || 0, unik(ia.map(r => butirKunci(r.p))));

  // ---- latihan singkat (KC): percobaan pertama
  const kc = [...kelompok(ev('kc_answer'), r => `${r.p.block}~${r.p.soal}`)].map(([k, g]) => {
    const per = [...kelompok(g, r => r.id).values()];
    return {
      kunci: k, blok: g[0].p.block, soal: g[0].p.soal, peserta: per.length,
      benar: per.filter(x => x[0].p.benar === true).length,
      ulang: per.filter(x => x.length > 1).length,
    };
  }).sort((a, b) => a.kunci.localeCompare(b.kunci, undefined, { numeric: true }));
  const kcPer = new Map([...kelompok(ev('kc_answer'), r => r.id)].map(([k, g]) => [k, unik(g.map(r => `${r.p.block}~${r.p.soal}`))]));

  // ---- kuis section
  const qa = ev('quiz_answer'), qs = ev('quiz_submit');
  const kuisLulus = new Map<string, Set<string>>();
  const kuis = [...new Set([...qa, ...qs].map(r => r.p.section).filter(x => x != null))].sort().map(sec => {
    const per = [...kelompok(qs.filter(r => r.p.section === sec), r => r.id)];
    const akhir = per.filter(([, g]) => g[g.length - 1].p.lulus_terbaik === true).map(([id]) => id);
    kuisLulus.set(sec, new Set(akhir));
    return {
      section: sec, menjawab: unik(qa.filter(r => r.p.section === sec).map(r => r.id)), submit: per.length,
      lulusPertama: per.filter(([, g]) => g[0].p.lulus === true).length, lulusAkhir: akhir.length,
      lebihSatu: per.filter(([, g]) => Number(g[g.length - 1].p.percobaan) > 1).length,
      medianPertama: median(per.map(([, g]) => g[0].p.persen).filter(x => x != null)),
      mode: terbanyak(per.flatMap(([, g]) => g.map(r => r.p.mode))) ?? '',
      minLulus: terbanyak(per.flatMap(([, g]) => g.map(r => r.p.min_lulus_persen))) ?? '',
    };
  });
  const submitPertama = new Map<string, number>();
  for (const r of qs) { const k = `${r.id}~${r.p.section}`; if (!submitPertama.has(k)) submitPertama.set(k, r.t); }
  const qa1 = qa.filter(r => { const t = submitPertama.get(`${r.id}~${r.p.section}`); return t === undefined || r.t <= t; });
  const soalKuis = [...kelompok(qa1, r => `${r.p.section}~${r.p.soal}`)].map(([k, g]) => {
    const per = [...kelompok(g, r => r.id).values()].map(x => x[0]);
    const benar = per.filter(r => r.p.benar === true).length;
    return {
      kunci: k, section: g[0].p.section, soal: g[0].p.soal, peserta: per.length, benar,
      pengecoh: terbanyak(per.filter(r => r.p.benar !== true).map(r => r.p.dipilih)),
      tanda: benar / per.length < 0.3 ? 'sulit' : benar / per.length > 0.95 ? 'mudah' : '',
    };
  }).sort((a, b) => a.kunci.localeCompare(b.kunci, undefined, { numeric: true }));

  const rw = ev('reading_warning');
  const peringatan = {
    kejadian: rw.length, peserta: unik(rw.map(r => r.id)),
    yakin: rw.filter(r => r.p.choice === 'yakin').length, kembali: rw.filter(r => r.p.choice === 'kembali').length,
  };

  // ---- Articulate
  const ar = ev('articulate_selesai'), aa = ev('articulate_aktif');
  const blokArt = [...new Set([...ar, ...aa].map(r => r.p.blok).filter(Boolean))].sort();
  const artLulus = kelompok(ar.filter(r => r.p.status === 'passed' || r.p.status === 'completed'), r => r.id);
  const artSelesai = new Set([...artLulus].filter(([, g]) => { const s = new Set(g.map(r => r.p.blok)); return blokArt.every(b => s.has(b)); }).map(([k]) => k));
  const artAktif = [...kelompok(aa, r => r.id).values()];
  const articulate = {
    blok: blokArt.length, selesai: blokArt.length ? artSelesai.size : 0, aktif: artAktif.length,
    medianMenit: median(artAktif.map(g => g.reduce((a, r) => a + (Number(r.p.ms) || 0), 0) / 60000)),
    medianObjek: median(artAktif.map(g => unik(g.flatMap(r => ((r.p.objek || []) as string[]).map(o => `${r.p.blok}~${o}`)))).filter(n => n > 0)),
    totalObjek: meta('art_total_objek') as number | undefined,
  };

  // ---- refleksi & catatan bersama
  const refJawab = ev('reflection_answer');
  const blokRef = [...new Set([...refJawab, ...ev('reflection_submit')].map(r => r.p.block).filter(Boolean))].sort();
  const refPer = new Map([...kelompok(refJawab, r => r.id)].map(([k, g]) => [k, new Set(g.map(r => r.p.block))]));
  const refleksi = blokRef.map(b => ({ blok: b, pengirim: [...refPer.values()].filter(s => s.has(b)).length }));
  const revisi = [...kelompok(ev('cocreation_note').filter(r => r.p.id != null), r => String(r.p.id)).values()]
    .map(g => g.reduce((a, b) => ((b.p.rev ?? b.p.ts ?? 0) >= (a.p.rev ?? a.p.ts ?? 0) ? b : a)))
    .filter(r => r.p.deleted !== true);
  const catatan = { hidup: revisi.length, peserta: unik(revisi.map(r => r.id)) };

  // ---- tangga keterlibatan
  let kini = peserta.filter(id => semuaLayar.has(id));
  const tangga: [string, number][] = [['Membuka semua layar', kini.length]];
  const naik = (nama: string, lolos: (id: string) => boolean) => { kini = kini.filter(lolos); tangga.push([nama, kini.length]); };
  if (nButir) naik(`+ membuka ${nButir} butir interaktif`, id => butirPer.get(id) === nButir);
  if (nVideo && video.length) naik(`+ ${nVideo} video sampai 100%`, id => (penuhVideo.get(id) || 0) >= nVideo);
  if (kc.length) naik(`+ menjawab ${kc.length} latihan singkat (KC)`, id => (kcPer.get(id) || 0) >= kc.length);
  if (kuis.length) naik(`+ lulus ${kuis.length} kuis section`, id => [...kuisLulus.values()].every(s => s.has(id)));
  if (blokArt.length) naik('+ Articulate selesai', id => artSelesai.has(id));
  if (blokRef.length) naik(`+ mengirim ${blokRef.length} refleksi`, id => blokRef.every(b => refPer.get(id)?.has(b)));

  // ---- waktu sesi
  const akhirSesi = new Map<string, number>();
  for (const r of ev('session_end')) if (!akhirSesi.has(r.sid) && r.p.total_ms != null) akhirSesi.set(r.sid, Number(r.p.total_ms));
  const tatapSesi = new Map([...kelompok(sv, r => r.sid)].map(([k, g]) => [k, g.reduce((a, r) => a + (Number(r.p.ms) || 0), 0)]));
  const ditinggal = [...akhirSesi].filter(([s]) => tatapSesi.has(s)).map(([s, t]) => Math.max(0, t - tatapSesi.get(s)!) / 60000);
  const tatapPeserta = [...kelompok(sv, r => r.id).values()].map(g => g.reduce((a, r) => a + (Number(r.p.ms) || 0), 0) / 60000);

  return {
    kebersihan: { baris: mentah.length, kembar, sesiUji: sesiUji.size, setelah: raw.length },
    akunUji: [...uji], kandidat,
    versi: { status: statusBatas, batas, terdampak: sebelumBatas },
    kohort: {
      peserta: N, sesi: unik(d.map(r => r.sid)),
      satuSesi: [...sesiPer.values()].filter(x => x === 1).length,
      rentang: d.length ? [d[0].t, d[d.length - 1].t] as const : null,
    },
    layar, semuaLayar: semuaLayar.size, sampaiAkhir,
    video, butir, kc, kuis, soalKuis, peringatan, articulate, refleksi, catatan, tangga,
    waktu: {
      sesiBerakhir: akhirSesi.size, medianSesi: median([...akhirSesi.values()].map(x => x / 60000)),
      medianDitinggal: median(ditinggal), ditinggalLama: ditinggal.filter(x => x > 10).length, ditinggalN: ditinggal.length,
      medianTatap: median(tatapPeserta),
    },
    ditegur: unik(ev('teguran_ai').map(r => r.id)),
    /* Penanda export: field ini baru dikirim modul sejak tanggal di sebelahnya. */
    adaNilaiLengkap: ssNyata.some(r => r.p.total_kc !== undefined),
    adaTotalArticulate: ssNyata.some(r => r.p.total_articulate !== undefined),
    sesiDipakai: new Set(d.map(r => r.sid)),
  };
}
export type Hitungan = ReturnType<typeof hitung>;

/* "1:20-3:05" -> menit-menit yang kena ("1:00-2:00", ...), supaya lompatan yang
   tumpang-tindih antarpeserta bisa dijumlah walau ujungnya tidak persis sama. */
function menitTerlompat(titik: string[]): Set<string> {
  const detik = (s: string) => s.split(':').reduce((a, x) => a * 60 + Number(x), 0);
  const hasil = new Set<string>();
  for (const t of titik) {
    const [a, b] = t.split('-').map(detik);
    if (!(b > a)) continue;
    for (let m = Math.floor(a / 60); m * 60 < b; m++) hasil.add(`${m}:00-${m + 1}:00`);
  }
  return hasil;
}

// ------------------------------------------------------------------ tampilan

const angka = (x: number | null | undefined, des = 1) =>
  x == null ? '-' : (Math.round(x * 10 ** des) / 10 ** des).toString().replace('.', ',');
const dari = (k: number, n: number | null) => n ? `${k} dari ${n} (${angka(k / n * 100, 0)}%)` : `${k}`;
const sel = (x: unknown) => String(x ?? '').replace(/\s+/g, ' ').replace(/\|/g, '/').trim() || '-';
const tabel = (kepala: string[], isi: unknown[][]) =>
  [kepala, kepala.map(() => '---'), ...isi].map(r => `| ${r.map(sel).join(' | ')} |`).join('\n');
const tanggal = (t: number) => new Date(t).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' });

export function tulisHitungan(h: Hitungan, nilai: Baris[], html: Baris[]): string {
  const N = h.kohort.peserta, b: string[] = [];
  b.push(`### 1. Yang dihitung

- Peserta: **${N}**, sesi: **${h.kohort.sesi}** (${h.kohort.satuSesi} peserta satu sesi, ${N - h.kohort.satuSesi} dua sesi atau lebih).
- Periode: ${h.kohort.rentang ? `${tanggal(h.kohort.rentang[0])} sampai ${tanggal(h.kohort.rentang[1])} WIB` : '-'}.
- Akun uji yang sudah dikeluarkan: ${h.akunUji.length}. Baris awal ${h.kebersihan.baris}, baris kembar dibuang ${h.kebersihan.kembar}, sesi uji dibuang ${h.kebersihan.sesiUji}.
- Batas versi final modul: ${h.versi.status}${h.versi.terdampak ? `, ${h.versi.terdampak} peserta terdampak` : ''}.
- ${h.kandidat.length
    ? `Kemungkinan akun uji yang MASIH ikut dihitung (NIP tidak wajar): ${h.kandidat.map(k => `${sel(k.nama)} (${k.id})`).join('; ')}. Sebutkan di laporan, jangan dibuang sendiri.`
    : 'Tidak ada lagi NIP yang tidak wajar.'}`);

  b.push(`### 2. Waktu dan ketuntasan

- Membuka semua layar: ${dari(h.semuaLayar, N)}. Sampai layar terakhir: ${dari(h.sampaiAkhir, N)}.
- Median waktu tatap layar per peserta (semua sesi): ${angka(h.waktu.medianTatap)} menit.
- Median lama sesi: ${angka(h.waktu.medianSesi)} menit; median waktu ditinggal per sesi: ${angka(h.waktu.medianDitinggal)} menit (dari ${h.waktu.sesiBerakhir} sesi yang tercatat berakhir).
- Sesi yang ditinggal lebih dari 10 menit: ${dari(h.waktu.ditinggalLama, h.waktu.ditinggalN)}.`);

  b.push('### 3. Peta halaman\n\n' + tabel(
    ['Layar', 'Peserta membuka', 'Berhenti di sini', 'Median detik aktif', '5 detik atau kurang', '10 detik atau kurang', 'Rata-rata kunjungan', 'Di bawah separuh waktu baca wajar'],
    h.layar.map(l => [l.kunci.startsWith('slide-') ? `Slide ${l.kunci.slice(6)}: ${l.label}` : l.label, dari(l.peserta, N), l.berhenti, angka(l.median), dari(l.le5, l.peserta), dari(l.le10, l.peserta),
      angka(l.kunjungan), l.cepatN ? dari(l.cepat, l.cepatN) : 'tidak terekam']))
    + '\n\n"Berhenti di sini" = layar terjauh yang pernah dibuka peserta. "Tidak terekam" bukan berarti tidak ada yang membaca cepat.');

  const k: string[] = [];
  if (h.video.length) k.push('**Video**\n\n' + tabel(
    ['Video', 'Slide', 'Mulai menonton', 'Sampai 100%', 'Dilompati', 'Dipercepat', '100% tanpa lompat/percepat', 'Ditonton ulang', 'Menit yang paling banyak dilompati'],
    h.video.map(v => [v.blok, v.slide, dari(v.mulai, v.terpapar), v.p100, v.lompat, v.dipercepat, v.bersih, v.ulang,
      v.titik.map(([t, n]) => `${t} (${n} peserta)`).join('; ')])));
  if (h.butir.length) k.push('**Butir interaktif**\n\n' + tabel(['Slide', 'Butir (jenis/id/urutan)', 'Membuka'],
    h.butir.map(x => [x.slide, x.butir.replace(/\|/g, '/'), dari(x.membuka, x.terpapar)])));
  if (h.kc.length) k.push('**Latihan singkat (KC), percobaan pertama**\n\n' + tabel(['Blok', 'Soal', 'Menjawab', 'Benar', 'Lebih dari 1 percobaan'],
    h.kc.map(x => [x.blok, x.soal, x.peserta, dari(x.benar, x.peserta), x.ulang])));
  if (h.kuis.length) {
    k.push('**Kuis section**\n\n' + tabel(['Section', 'Mode', 'Batas lulus', 'Mengumpulkan', 'Lulus percobaan pertama', 'Lulus akhir', 'Lebih dari 1 percobaan', 'Median nilai pertama'],
      h.kuis.map(x => [x.section, x.mode, x.minLulus, x.submit, dari(x.lulusPertama, x.submit), dari(x.lulusAkhir, x.submit), x.lebihSatu, angka(x.medianPertama)])));
    k.push('**Soal kuis, percobaan pertama**\n\n' + tabel(['Section', 'Soal', 'Menjawab', 'Benar', 'Pilihan salah terbanyak', 'Tanda'],
      h.soalKuis.map(x => [x.section, x.soal, x.peserta, dari(x.benar, x.peserta), x.pengecoh, x.tanda]))
      + '\n\nNomor soal, blok, dan pilihan ditulis seperti di data mentah. "Sulit" = benar di bawah 30%, "mudah" = di atas 95% (ambang bawaan, bukan standar baku).');
  }
  if (h.peringatan.kejadian) k.push(`**Peringatan baca cepat** (muncul sebelum kuis section): ${h.peringatan.kejadian} kejadian pada ${h.peringatan.peserta} peserta; ${h.peringatan.yakin} kali memilih lanjut, ${h.peringatan.kembali} kali kembali membaca.`);
  if (h.articulate.blok) k.push(`**Articulate**: selesai ${dari(h.articulate.selesai, N)}.` + (h.articulate.aktif
    ? ` Aktivitas terekam pada ${h.articulate.aktif} peserta: median ${angka(h.articulate.medianMenit)} menit aktif, median ${angka(h.articulate.medianObjek)} objek diklik${h.articulate.totalObjek ? ` dari ${h.articulate.totalObjek}` : ''}.`
    : ' Menit aktif dan klik objek tidak terekam di modul ini.'));
  if (h.refleksi.length) k.push('**Refleksi**: ' + h.refleksi.map(r => `${sel(r.blok)} dikirim ${dari(r.pengirim, N)}`).join('; ') + '. Isinya di tabel E.');
  if (h.catatan.hidup) k.push(`**Catatan bersama**: ${h.catatan.hidup} catatan dari ${h.catatan.peserta} peserta. Isinya di tabel D.`);
  if (html.length) k.push('**Konten HTML bebas**\n\n' + tabel(
    ['Blok', 'Slide', 'Peserta', 'Median menit tampil', 'Menit baca wajar', 'Terlalu cepat / Wajar / Lama', 'Median % terlihat', 'Pindah tab', 'Ditinggal diam', 'Rata-rata % elemen dicoba', 'Melapor selesai'],
    [...kelompok(html, r => String(r.blok))].map(([blok, g]) => {
      const st = (s: string) => g.filter(r => String(r.status_baca).startsWith(s)).length;
      const coba = g.map(r => r.persen_dicoba).filter(x => x !== '' && x != null).map(Number);
      return [blok, g[0].slide, g.length, angka(median(g.map(r => Number(r.menit_tampil) || 0)), 2), angka(Number(g[0].menit_baca_wajar) || null, 2),
        `${st('Terlalu')} / ${st('Wajar')} / ${st('Lama')}`, angka(median(g.map(r => Number(r.persen_terlihat) || 0)), 0),
        g.reduce((a, r) => a + (Number(r.pindah_tab) || 0), 0), g.reduce((a, r) => a + (Number(r.ditinggal_diam) || 0), 0),
        coba.length ? angka(coba.reduce((a, x) => a + x, 0) / coba.length, 0) : '-', g.filter(r => r.selesai).length];
    })));
  b.push('### 4. Komponen modul\n\n' + (k.join('\n\n') || 'Tidak ada komponen lain yang terekam di modul ini.')
    + '\n\nKomponen yang tidak disebut di sini tidak terekam; jangan ditulis "tidak ada".');

  b.push('### 5. Tangga keterlibatan\n\n' + tabel(['Langkah (berurutan)', 'Peserta'], h.tangga.map(([n, x]) => [n, dari(x, N)])));

  if (nilai.length) {
    const v = nilai.map(r => Number(r.nilai_aktivitas));
    const komp = new Map<string, number[]>(), kurang = new Map<string, number>();
    for (const r of nilai) {
      for (const m of String(r.rincian_komponen || '').matchAll(/([^;]+?) (\d+(?:\.\d+)?) \(bobot/g)) {
        const nm = m[1].trim(); komp.set(nm, [...(komp.get(nm) || []), Number(m[2])]);
      }
      for (const x of String(r.pengurang || '').split(';').map(s => s.trim()).filter(Boolean)) {
        const nm = x.replace(/^-\d+ /, '').replace(/ \(\d+ kali\)$/, ''); kurang.set(nm, (kurang.get(nm) || 0) + 1);
      }
    }
    const tinjau = nilai.filter(r => r.perlu_ditinjau === 'YA');
    b.push(`### 6. Nilai Aktivitas (angka resmi, jangan dihitung ulang)

- ${nilai.length} peserta ber-NIP: terendah ${angka(Math.min(...v), 0)}, median ${angka(median(v))}, tertinggi ${angka(Math.max(...v), 0)}. Di bawah 60: ${dari(v.filter(x => x < 60).length, v.length)}.
- Pengurang: ${[...kurang].map(([n, x]) => `${n} (${x} peserta)`).join('; ') || 'tidak ada'}.

${tabel(['Komponen', 'Peserta', 'Median', 'Di bawah 60'], [...komp].map(([n, x]) => [n, x.length, angka(median(x), 0), x.filter(y => y < 60).length]))}

**Perlu Ditinjau: ${tinjau.length} peserta** (indikasi, bukan bukti).${tinjau.length ? '\n\n' + tabel(['Nama', 'NIP', 'Nilai Aktivitas', 'Alasan teknis'], tinjau.map(r => [r.nama, r.nip, r.nilai_aktivitas, r.alasan_ditinjau])) : ''}`);
  }

  const batasan: string[] = [];
  if (!h.adaNilaiLengkap) batasan.push('Modul ini di-export sebelum 21 Des 2026: waktu baca wajar, jumlah latihan, jumlah refleksi, dan rincian tontonan ulang tidak terkirim. Nilai Aktivitas dihitung dari komponen yang terekam saja, dan "Membaca halaman" dianggap cukup bila slide dibuka minimal 1 detik.');
  if (h.articulate.blok && !h.adaTotalArticulate) batasan.push('Modul ini punya Articulate, tetapi versi modulnya belum mengirim jumlahnya, jadi Nilai Aktivitas TIDAK memuat komponen Konten Articulate.');
  if (batasan.length) b.push('### 7. Batasan khusus modul ini (wajib disebut)\n\n' + batasan.map(x => `- ${x}`).join('\n') + '\n- Saran: export ulang modul dari TEMPA lalu unggah lagi ke LMS.');
  return b.join('\n\n');
}

// ------------------------------------------------------------------ samarkan

export interface Samaran {
  /** Ganti kolom identitas sebuah baris (nip/nama atau learner_id/learner_name). */
  baris: <T extends Baris>(r: T) => T;
  kunci: { kode: string; nip_samaran: string; nama: string; nip: string }[];
}

/* Nama & NIP diganti kode (P001) dan NIP samaran. NIP samarannya tetap 18
   digit supaya skrip tidak menganggap semua orang akun uji. Akun uji dan NIP
   janggal sengaja TIDAK disamarkan: skrip mengenali akun uji dari namanya.
   Nama/NIP yang ditulis peserta di dalam jawaban ikut diganti kalau sama
   persis; nama panggilan atau nama orang lain tidak tertangkap. */
export function buatSamaran(semua: Baris[]): Samaran {
  const peta = new Map<string, { kode: string; nip_samaran: string; nama: string }>();
  const ujiId = new Set(semua.filter(r => namaUji(r.learner_name ?? r.nama)).map(r => String(r.learner_id ?? r.nip ?? '')));
  for (const r of semua) {
    const id = String(r.learner_id ?? r.nip ?? '').trim(), nama = String(r.learner_name ?? r.nama ?? '').trim();
    if (!id || ujiId.has(id)) continue;
    const ada = peta.get(id);
    if (ada) { if (!ada.nama) ada.nama = nama; continue; }
    const n = peta.size + 1;
    peta.set(id, {
      kode: 'P' + String(n).padStart(3, '0'), nama,
      nip_samaran: nipJanggal(id) ? `NIP-JANGGAL-${n}` : '98765432100000' + String(n).padStart(4, '0'),
    });
  }
  const namaKe = new Map([...peta.values()].filter(x => x.nama.length >= 5).map(x => [x.nama.toLowerCase(), x.kode]));
  const pola = namaKe.size ? new RegExp('(?<![\\p{L}\\d])(?:' + [...namaKe.keys()].sort((a, b) => b.length - a.length)
    .map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\p{L}\\d])', 'giu') : null;
  const teks = (s: string) => {
    const t = s.replace(/\d{8,}/g, x => peta.get(x)?.nip_samaran ?? x);
    return pola ? t.replace(pola, x => namaKe.get(x.toLowerCase()) ?? x) : t;
  };
  const dalam = (v: any): any => typeof v === 'string' ? teks(v) : Array.isArray(v) ? v.map(dalam)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dalam(x)])) : v;
  /* Cuma kolom tulisan peserta yang disisir; menyisir semua kolom di jutaan
     huruf data mentah bikin browser macet untuk modul besar. */
  const TULISAN = ['jawaban', 'catatan', 'isian', 'catatan_html'];
  const JENIS_TULISAN = new Set(['reflection_answer', 'cocreation_note', 'html_aktif', 'html_catat']);
  return {
    baris: r => {
      const x = peta.get(String(r.learner_id ?? r.nip ?? '').trim());
      const o: Baris = { ...r };
      if (x) {
        if ('learner_id' in o) o.learner_id = x.nip_samaran;
        if ('nip' in o) o.nip = x.nip_samaran;
        if ('learner_name' in o) o.learner_name = x.kode;
        if ('nama' in o) o.nama = x.kode;
      } else if (!ujiId.has(String(r.learner_id ?? r.nip ?? ''))) {
        if (o.learner_name) o.learner_name = 'tanpa NIP';
        if (o.nama) o.nama = 'tanpa NIP';
      }
      for (const k of TULISAN) if (typeof o[k] === 'string') o[k] = teks(o[k]);
      /* Isinya identitas asli orang yang sesinya ditandai; skrip cuma butuh session_id-nya. */
      if (o.event_type === 'tandai_uji') o.payload = {};
      if (o.payload && JENIS_TULISAN.has(o.event_type)) o.payload = dalam(o.payload);
      return o as typeof r;
    },
    kunci: [...peta].map(([nip, x]) => ({ kode: x.kode, nip_samaran: x.nip_samaran, nama: x.nama, nip })),
  };
}
