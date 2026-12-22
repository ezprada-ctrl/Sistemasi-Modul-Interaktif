import { useEffect, useMemo, useRef, useState } from 'react';
import type { Block, ModuleData } from '../types';
import { normalizeModule, moduleFromJson, slugify, reslug } from '../types';
import { generateHtml, listDrafts, loadDraft, saveDraft, renameDraft, copyDraft, deleteDraft } from '../api';
import { namaBerkas, namaBerkasLms } from '../namaBerkas';
import { articulateBlocks, exportScormZip, type ZipProgress } from '../scormZip';
import { sematkanGambarDataUri } from '../assetEmbed';
import PaketExportDialog from './PaketExportDialog';
import Icon from './Icon';
import BarProgres from './BarProgres';

/** Menyorot bagian nama draft yang cocok dengan ketikan, supaya alasan sebuah
 *  baris ikut tampil kelihatan langsung — bukan cuma "percaya saja". */
function SorotCocok({ teks, cari }: { teks: string; cari: string }) {
  const q = cari.trim().toLowerCase();
  const i = q ? teks.toLowerCase().indexOf(q) : -1;
  if (i < 0) return <>{teks}</>;
  return (
    <>
      {teks.slice(0, i)}
      <mark style={{ background: 'var(--ink-soft)', color: 'var(--text)', fontWeight: 700, borderRadius: 3 }}>
        {teks.slice(i, i + q.length)}
      </mark>
      {teks.slice(i + q.length)}
    </>
  );
}

/** Angka-angka untuk panel "Ringkasan modul": cukup buat penyusun memastikan
 *  sekilas bahwa modul yang mau dikirim memang yang dia maksud. */
function ringkasanModul(module: ModuleData) {
  let video = 0, refleksi = 0;
  const walk = (blocks?: Block[]) => {
    for (const b of blocks || []) {
      if (b.type === 'media') video++;
      else if (b.type === 'reflection') refleksi++;
      else if (b.type === 'grid' || b.type === 'modal') walk(b.blocks);
    }
  };
  for (const s of module.slides || []) walk(s.blocks);
  const soal = Object.values(module.quizzes || {}).reduce((n, q) => n + (q?.length || 0), 0);
  return { halaman: (module.slides || []).length, soal, video, refleksi };
}

interface Props {
  module: ModuleData;
  setModule: (m: ModuleData) => void;
  // Import Project JSON dari tab ini = GANTI project yang lagi terbuka. Ditangani
  // di App.tsx (handleImportJson): reset undo history + arahkan autosave ke slug
  // baru — sama persis dengan jalur "Import dari file JSON" di modal Project.
  onImportJson: (data: ModuleData) => void;
  // false selama modul sungguhan masih dimuat dari server waktu aplikasi
  // baru dibuka - pratinjau menunggu, gak membangun modul kosong pengganti.
  siap?: boolean;
}

export default function PreviewExport({ module, setModule, onImportJson, siap = true }: Props) {
  const [html, setHtml] = useState('');
  /* Paket modul = beberapa modul jadi SATU berkas. Dialognya berdiri
     sendiri karena isinya bukan soal modul yang sedang dibuka: dia menarik
     draft lain dan bisa menerima berkas HTML dari luar aplikasi. */
  const [paketOpen, setPaketOpen] = useState(false);
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState<string[]>([]);
  const [status, setStatus] = useState('');
  const [zip, setZip] = useState<ZipProgress | null>(null);
  // Kemajuan menyematkan gambar waktu Export HTML (gambar ke-i dari total).
  const [semat, setSemat] = useState<{ i: number; total: number } | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  // Mode kelola daftar draft: hapus + atur urutan (drag). Digembok password
  // karena hapus itu permanen DAN daftar draft dipakai bareng semua orang.
  const [manage, setManage] = useState(false);
  // Urutan tampilan draft — SIMPANAN LOKAL per-peramban (localStorage), bukan
  // di server: ini "rak" pribadi si pengguna, gak boleh ngubah urutan yang
  // dilihat orang lain. Draft yang gak ada di daftar ini nyusul di belakang,
  // urut abjad.
  const [draftOrder, setDraftOrder] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('pe:draft-order') || '[]'); } catch { return []; }
  });
  const dragFrom = useRef<string | null>(null);
  // Kotak cari daftar draft. Menyaring sejak huruf PERTAMA diketik — daftarnya
  // sudah puluhan nama yang berpola mirip (`nama_topik-mtxxxxx-n`), jadi
  // menunggu 2-3 huruf cuma bikin orang mengetik nama lengkap.
  const [cariDraft, setCariDraft] = useState('');

  // Pratinjau langsung dibangun begitu tab dibuka. Dulu baru muncul setelah
  // tombol "Live Preview" diklik, jadi kesan pertama tab ini = halaman kosong.
  const [memuatPreview, setMemuatPreview] = useState(false);
  const [perangkat, setPerangkat] = useState<'laptop' | 'hp'>('laptop');
  const iframeRef = useRef<HTMLIFrameElement>(null);
  // Dibangun ulang tiap kali isi modul berubah, bukan cuma sekali waktu tab
  // dibuka. Kalau aplikasi dibuka langsung di tab ini, yang ada di tangan pada
  // detik pertama masih modul kosong pengganti - modul sungguhan baru datang
  // dari server sesaat kemudian. Tanpa ini pratinjaunya tertinggal di modul
  // kosong itu sampai "Muat ulang" diklik. Hal yang sama berlaku setelah
  // memuat draft lain dari menu Draft.
  const pertamaKali = useRef(true);
  useEffect(() => {
    if (!siap) return;
    const tunda = pertamaKali.current ? 0 : 500;
    pertamaKali.current = false;
    const t = setTimeout(() => { doPreview(); }, tunda);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [module, siap]);

  function layarPenuh() {
    iframeRef.current?.requestFullscreen?.().catch(() => {});
  }

  // Urusan draft (simpan, buka draft lain, JSON, Dev) jarang dipakai waktu mau
  // kirim modul, jadi dikumpulkan di satu menu supaya gak memenuhi halaman.
  const [draftOpen, setDraftOpen] = useState(false);
  const [memuatDraft, setMemuatDraft] = useState(false);
  const draftMenuRef = useRef<HTMLDivElement>(null);
  function toggleDraftMenu() {
    const buka = !draftOpen;
    setDraftOpen(buka);
    if (buka) { setStatus(''); setError(''); refreshDrafts(); }
  }
  useEffect(() => {
    if (!draftOpen) return;
    const luar = (e: MouseEvent) => {
      if (draftMenuRef.current && !draftMenuRef.current.contains(e.target as Node)) setDraftOpen(false);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setDraftOpen(false); };
    document.addEventListener('mousedown', luar);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', luar); document.removeEventListener('keydown', esc); };
  }, [draftOpen]);

  const MANAGE_PASSWORD = 'PasswordPE100%';

  function sortByOrder(list: string[]): string[] {
    return [...list].sort((a, b) => {
      const ia = draftOrder.indexOf(a);
      const ib = draftOrder.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
  }
  // Daftar yang benar-benar dirender: urutan rak pribadi, lalu disaring &
  // diperingkat ulang oleh ketikan. Nama yang DIAWALI ketikan naik ke atas,
  // sisanya (cocok di tengah nama) menyusul dengan urutan aslinya utuh —
  // makin panjang yang diketik, makin sedikit yang lolos saringan.
  const draftTampil = useMemo(() => {
    const urut = sortByOrder(drafts);
    const q = cariDraft.trim().toLowerCase();
    if (!q) return urut;
    const cocok = urut.filter(d => d.toLowerCase().includes(q));
    return cocok.sort((a, b) =>
      Number(!a.toLowerCase().startsWith(q)) - Number(!b.toLowerCase().startsWith(q)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drafts, draftOrder, cariDraft]);

  // Seret-atur-urutan dimatikan selama menyaring: yang kelihatan cuma sebagian
  // daftar, jadi menjatuhkan satu baris ke baris lain menghasilkan urutan yang
  // gak bisa ditebak dari layar.
  const bisaSeret = manage && !cariDraft.trim();

  function persistOrder(next: string[]) {
    setDraftOrder(next);
    try { localStorage.setItem('pe:draft-order', JSON.stringify(next)); } catch { /* kuota penuh — urutan gak kesimpen, fitur tetap jalan */ }
  }
  function toggleManage() {
    if (manage) { setManage(false); setStatus('Mode kelola draft dimatikan.'); return; }
    setError('');
    const p = window.prompt('Password mode kelola draft:');
    if (p === null) return;
    if (p === MANAGE_PASSWORD) {
      setManage(true);
      setStatus('Mode kelola draft aktif — seret gagang titik-titik buat atur urutan, ikon tempat sampah buat hapus.');
    } else {
      setError('Password salah.');
    }
  }
  function reorder(from: string, target: string) {
    if (!from || from === target) return;
    const vis = sortByOrder(drafts).filter(x => x !== from);
    const ti = vis.indexOf(target);
    vis.splice(ti < 0 ? vis.length : ti, 0, from);
    persistOrder(vis);
  }
  async function doDelete(name: string) {
    if (!window.confirm(`Hapus draft "${name}" PERMANEN?\nIni ngefek ke daftar draft yang dipakai bareng semua orang, dan gak bisa dibatalkan.`)) return;
    setError('');
    try {
      await deleteDraft(name);
      persistOrder(draftOrder.filter(o => o !== name));
      setStatus(`Draft "${name}" dihapus`);
      refreshDrafts();
    } catch (e: any) {
      setError(e.message);
    }
  }

  // Project DIDAUR ULANG = judul modulnya berganti padahal slug-nya tetap.
  // Akibatnya cuma kelihatan jauh di belakang: modul lama dan modul baru
  // sama-sama mengirim module_slug yang sama, jadi sesi peserta dari dua
  // pelatihan berbeda numpuk jadi satu di Command Center dan gak bisa
  // dibongkar lagi dari data (itu yang bikin tanda "⚠ slug bentrok").
  // Dicegat di titik EXPORT, bukan waktu judulnya diketik: mengganti judul
  // sambil menyusun itu wajar dan sering, yang bikin bentrok cuma modul kedua
  // yang benar-benar keluar ke LMS.
  // Cuma berlaku kalau perekaman aktif - tanpa itu gak ada data yang bisa
  // nyampur, dan peringatannya cuma jadi gangguan.
  //
  // Ditanyakan sebagai SATU pertanyaan dengan dua jawaban sekali klik. Dulu
  // berupa peringatan yang menyuruh batal lalu menggandakan project sendiri;
  // jalan keluarnya kepanjangan, jadi orang memilih "tetap export" dan
  // rekamannya tetap bercampur. Jawaban "Modul baru" sekarang langsung
  // memberi modul ini slug baru, lalu export jalan terus.
  //
  // Mengembalikan modul yang harus diekspor (slug-nya bisa baru), atau null
  // kalau dibatalkan.
  const [tanyaDaurUlang, setTanyaDaurUlang] = useState<((j: 'baru' | 'sama' | null) => void) | null>(null);
  async function modulUntukExport(): Promise<ModuleData | null> {
    const judul = (module.title || '').trim();
    const dulu = (module.lastExportTitle || '').trim();
    if (!module.trackActivity || !dulu || dulu === judul) return module;
    const jawab = await new Promise<'baru' | 'sama' | null>(res => setTanyaDaurUlang(() => res));
    setTanyaDaurUlang(null);
    if (jawab === null) return null;
    if (jawab === 'sama') return module;
    // Slug baru = rekaman Command Center-nya terpisah dari modul lama. Autosave
    // ikut pindah ke slug ini (App.tsx menyimpan ke module.slug).
    const baru: ModuleData = { ...module, slug: reslug(module.slug), lastExportTitle: undefined };
    setModule(baru);
    return baru;
  }

  // Dipanggil setelah export BERHASIL, supaya pertanyaan di atas gak diulang
  // tiap kali untuk judul yang sama - dia sudah dijawab sekali.
  function catatJudulExport(m: ModuleData) {
    if (!m.trackActivity) return;
    if ((m.lastExportTitle || '') === (m.title || '')) return;
    setModule({ ...m, lastExportTitle: m.title });
  }

  // Nomor urut permintaan: kalau dua pembangunan tumpang tindih, hanya yang
  // TERAKHIR yang boleh tampil - jawaban lama yang datang belakangan gak boleh
  // menimpa pratinjau yang lebih baru.
  const nomorPreview = useRef(0);
  async function doPreview() {
    const nomor = ++nomorPreview.current;
    setError('');
    setMemuatPreview(true);
    try {
      const out = await generateHtml(module);
      if (nomor === nomorPreview.current) setHtml(out);
    } catch (e: any) {
      if (nomor === nomorPreview.current) setError(e.message);
    } finally {
      if (nomor === nomorPreview.current) setMemuatPreview(false);
    }
  }

  async function doExport() {
    setError('');
    setStatus('');
    const m = await modulUntukExport();
    if (!m) return;
    try {
      const mentah = await generateHtml(m);
      // Gambar disematkan jadi data URI dulu. Tanpa ini file HTML-nya cuma
      // MENUNJUK ke Supabase Storage: kelihatan normal waktu dibuka di laptop
      // sendiri, tapi gambarnya hilang begitu diupload ke KLC (halamannya
      // disajikan dari server LMS yang gak menjangkau host luar).
      setSemat({ i: 0, total: 0 });
      const { html: out, gagal, jumlah } = await sematkanGambarDataUri(
        mentah,
        (i, total) => setSemat({ i, total }),
      ).finally(() => setSemat(null));
      // Baris status di bawah tombol warnanya hijau (sukses), jadi kabar
      // "ada yang gagal" gak boleh nebeng di situ - itu masuk baris error.
      setStatus(jumlah ? `${jumlah} gambar ikut tersemat di file HTML.` : '');
      if (gagal.length) {
        setError(
          `${gagal.length} gambar gagal ditarik dan cuma jadi tautan — gambar itu bakal kosong di LMS. ` +
          `Coba export ulang; kalau tetap gagal, upload ulang gambarnya di modul.`,
        );
      }
      const blob = new Blob([out], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = namaBerkasLms(m.title || m.slug, '', 'html');
      a.click();
      URL.revokeObjectURL(url);
      catatJudulExport(m);
    } catch (e: any) {
      setError(e.message);
    }
  }

  // Export "mentah": simpan seluruh ModuleData sebagai file .json. Bentuknya
  // IDENTIK dengan yang dibolak-balik saveDraft/loadDraft ke server — jadi ini
  // salinan portabel buat backup, commit ke git, atau nyerahin modul ke orang
  // di mesin lain. Dibaca balik lewat "Import dari file JSON" di modal Project.
  function doExportJson() {
    setError('');
    const blob = new Blob([JSON.stringify(module, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const nama = namaBerkas(module.title || module.slug, 'Project', 'json');
    a.download = nama;
    a.click();
    URL.revokeObjectURL(url);
    setStatus(`Project JSON diunduh (${nama})`);
  }

  // Kebalikan doExportJson: muat file .json (ModuleData) dari disk jadi project
  // yang dibuka. moduleFromJson yang memvalidasi bentuk + menormalkan + menomori
  // ulang slide; kalau formatnya salah dia melempar pesan yang aman ditampilkan.
  async function doImportJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // biar file yang sama bisa dipilih ulang setelah error
    if (!file) return;
    setError('');
    setStatus('');
    let data: ModuleData;
    try {
      data = moduleFromJson(await file.text());
    } catch (err: any) {
      setError(err?.message || 'Gagal membaca file.');
      return;
    }
    // Namai draft-nya sendiri. Tanpa ini modul mewarisi slug yang kebetulan ada
    // di file, dan autosave berikutnya bisa menimpa draft server yang namanya
    // kebetulan sama. Prompt sekaligus jadi titik konfirmasi (batal = urung).
    const jawab = window.prompt(
      `Impor "${data.title}" (${data.sections.length} section, ${data.slides.length} slide) sebagai draft.\n` +
      `Project yang terbuka sekarang ("${module.slug}") tetap tersimpan.\n\n` +
      `Nama draft untuk modul yang diimpor:`,
      // Slug-nya masih kepakai draft lain = ini penggandaan, bukan pemulihan.
      // Usulkan slug baru supaya rekaman Command Center-nya kepisah; nama
      // lamanya masih bisa diketik ulang kalau memang mau menimpa.
      drafts.includes(data.slug) ? reslug(data.slug) : data.slug,
    );
    if (jawab === null) return; // batal
    const slug = slugify(jawab) || data.slug;
    // Nama itu sudah dipakai draft lain di server? Autosave bakal menimpanya
    // diam-diam kalau diteruskan. (Tidak dipersoalkan kalau namanya = project
    // yang sedang terbuka — itu memang "muat ulang versi terbaru".)
    try {
      const adaDrafts = await listDrafts();
      if (adaDrafts.includes(slug) && slug !== module.slug &&
          !window.confirm(`Draft "${slug}" sudah ada di server. Timpa dengan modul yang diimpor?`)) {
        return;
      }
    } catch { /* daftar draft gak kebaca — lanjut, autosave yang jadi penentu */ }
    // Diimpor dengan slug lain = modul tersendiri; catatan judul terakhir
    // diunduh milik modul asalnya, jadi gak ikut.
    onImportJson(slug === data.slug ? { ...data, slug } : { ...data, slug, lastExportTitle: undefined });
    setStatus(`Modul diimpor sebagai draft "${slug}" — ${data.sections.length} section, ${data.slides.length} slide.`);
  }

  // Paket SCORM .zip — satu-satunya bentuk export yang membawa serta konten
  // Articulate. Dirakit di browser (lihat scormZip.ts), jadi ukuran paketnya
  // gak dibatasi limit fungsi serverless.
  async function doExportScorm() {
    setError('');
    const m = await modulUntukExport();
    if (!m) return;
    setZip({ fase: 'html', pesan: 'Menyiapkan…', persen: null });
    try {
      await exportScormZip(m, setZip);
    } catch (e: any) {
      // Dialog "Simpan sebagai" yang ditutup pengguna = batal, bukan kegagalan
      // yang perlu ditampilkan sebagai error merah.
      if (e?.name !== 'AbortError') setError(e.message);
      setZip(null);
      return;
    }
    catatJudulExport(m);
    setTimeout(() => setZip(null), 4000);
  }

  // Tanpa try/catch, kegagalan server (mis. database draft menolak permintaan)
  // jadi promise yang ditolak diam-diam: tombol terasa "mati" tanpa pesan apa pun.
  async function refreshDrafts() {
    setError('');
    setMemuatDraft(true);
    try {
      setDrafts(await listDrafts());
    } catch (e: any) {
      setError(`Gagal memuat daftar draft: ${e.message}`);
    } finally {
      setMemuatDraft(false);
    }
  }

  async function doSave() {
    setError('');
    try {
      await saveDraft(module.slug, module);
      setStatus(`Tersimpan sebagai draft "${module.slug}"`);
      refreshDrafts();
    } catch (e: any) {
      setError(`Gagal menyimpan draft: ${e.message}`);
    }
  }

  async function doLoad(name: string) {
    setError('');
    try {
      const data = await loadDraft(name);
      setModule(normalizeModule(data));
      setStatus(`Draft "${name}" dimuat`);
    } catch (e: any) {
      setError(`Gagal memuat draft "${name}": ${e.message}`);
    }
  }

  // Duplicates the draft under a new name the user picks. Doesn't touch
  // whatever's currently open in the editor - just adds a new independent
  // copy to the list, ready to load later.
  async function doCopy(name: string) {
    // Nama usulannya slug BARU berprefiks sama, bukan "<nama>-copy": salinan
    // itu modul kedua yang nantinya diakses & diselesaikan sendiri, jadi dia
    // butuh tarikan Command Center-nya sendiri. copyDraft sudah menulis slug
    // ini ke dalam JSON-nya juga, bukan cuma jadi nama draft.
    const newName = window.prompt(
      `Nama draft salinan dari "${name}":\n\n` +
      `Salinan dapat slug sendiri, jadi rekaman aktivitasnya di Command Center\n` +
      `terpisah dari modul asalnya.`,
      reslug(name),
    );
    if (!newName || !newName.trim() || newName.trim() === name) return;
    setError('');
    try {
      await copyDraft(name, newName.trim());
      setStatus(`Draft "${name}" disalin jadi "${newName.trim()}"`);
      refreshDrafts();
    } catch (e: any) {
      setError(e.message);
    }
  }

  // Changes an existing draft's name in place (not a copy - the old name
  // stops existing). If the draft being renamed is the one currently open
  // in the editor, module.slug is updated too - autosave targets whatever
  // module.slug currently holds (see App.tsx), so without this the very
  // next autosave would silently recreate the old name from stale state.
  async function doRename(name: string) {
    const newName = window.prompt(`Nama baru buat "${name}":`, name);
    if (!newName || !newName.trim() || newName.trim() === name) return;
    setError('');
    try {
      const slug = await renameDraft(name, newName.trim());
      setStatus(`Draft "${name}" diganti nama jadi "${slug}"`);
      if (module.slug === name) setModule({ ...module, slug });
      refreshDrafts();
    } catch (e: any) {
      setError(e.message);
    }
  }

  const artBlocks = articulateBlocks(module);
  const jumlahArt = artBlocks.length;
  const totalArtMb = artBlocks.reduce((n, b) => n + (b.artSize || 0), 0) / 1024 / 1024;
  const ringkas = ringkasanModul(module);

  const daftarDraft = (
    <>
      {manage && (
        <p className="hint" style={{ fontSize: 11.5, margin: '0 0 8px', color: 'var(--text-dim)' }}>
          Seret <strong><Icon name="grip" /></strong> buat atur urutan, <strong><Icon name="trash" /></strong> buat hapus permanen.
        </p>
      )}
      {/* Dulu semua draft ditumpuk sebagai chip yang membungkus ke bawah. Dengan
          puluhan nama berpola mirip, hasilnya dinding teks tanpa titik pijak:
          gak ada kolom yang lurus buat dipindai, dan nama yang dicari cuma bisa
          ditemukan dengan menyapu mata baris demi baris. Sekarang daftar satu
          kolom yang bisa disaring sambil mengetik. */}
      {drafts.length > 0 ? (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <input
              value={cariDraft}
              onChange={e => setCariDraft(e.target.value)}
              placeholder="Cari draft…"
              aria-label="Cari draft"
              autoFocus
              style={{ flex: 1, minWidth: 0 }}
            />
            {cariDraft && (
              <button className="btn-sm btn-ghost" onClick={() => setCariDraft('')} title="Hapus pencarian" aria-label="Hapus pencarian"><Icon name="x" /></button>
            )}
            <span className="hint" style={{ fontSize: 11.5, whiteSpace: 'nowrap' }}>
              {cariDraft.trim() ? `${draftTampil.length} dari ${drafts.length}` : `${drafts.length} draft`}
            </span>
          </div>

          {draftTampil.length === 0 ? (
            <p className="hint" style={{ fontSize: 12, margin: '8px 0 0' }}>
              Gak ada draft yang namanya mengandung “{cariDraft.trim()}”.
            </p>
          ) : (
            <div className="draft-list">
              {draftTampil.map(d => (
                <div
                  key={d}
                  className="draft-row"
                  onDragOver={bisaSeret ? (e) => e.preventDefault() : undefined}
                  onDrop={bisaSeret ? (e) => { e.preventDefault(); reorder(e.dataTransfer.getData('text/plain'), d); dragFrom.current = null; } : undefined}
                >
                  {manage && (
                    <span
                      draggable={bisaSeret}
                      onDragStart={bisaSeret ? (e) => { dragFrom.current = d; e.dataTransfer.setData('text/plain', d); e.dataTransfer.effectAllowed = 'move'; } : undefined}
                      onDragEnd={() => { dragFrom.current = null; }}
                      className="draft-grip"
                      style={{ cursor: bisaSeret ? 'grab' : 'not-allowed', opacity: bisaSeret ? 1 : 0.35 }}
                      title={bisaSeret ? 'Seret buat atur urutan' : 'Kosongkan kotak cari dulu buat atur urutan'}
                    ><Icon name="grip" /></span>
                  )}
                  <button className="draft-name" onClick={() => { doLoad(d); setDraftOpen(false); }} title={`Muat draft "${d}"`}>
                    <SorotCocok teks={d} cari={cariDraft} />
                  </button>
                  <span className="draft-actions">
                    <button className="btn-icon btn-sm btn-ghost" title="Duplikat draft ini" aria-label="Duplikat draft ini" onClick={() => doCopy(d)}><Icon name="copy" /></button>
                    <button className="btn-icon btn-sm btn-ghost" title="Ganti nama draft ini" aria-label="Ganti nama draft ini" onClick={() => doRename(d)}><Icon name="pencil" /></button>
                    {manage && (
                      <button className="btn-icon btn-sm btn-ghost" style={{ color: 'var(--danger)' }}
                        title="Hapus draft ini (permanen)" aria-label="Hapus draft ini" onClick={() => doDelete(d)}><Icon name="trash" /></button>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        memuatDraft
          ? <BarProgres label="Memuat daftar draft…" kunci="daftar-draft" kecil style={{ margin: 0 }} />
          : <p className="hint" style={{ margin: 0 }}>Belum ada draft tersimpan.</p>
      )}
    </>
  );

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '0 0 14px' }}>
        <h2 style={{ margin: 0 }}>Preview &amp; Export</h2>
        <div className="pe-menu" ref={draftMenuRef} style={{ marginLeft: 'auto' }}>
          <button aria-haspopup="true" aria-expanded={draftOpen} onClick={toggleDraftMenu}>
            Draft <span aria-hidden style={{ fontSize: 10, marginLeft: 4 }}>▾</span>
          </button>
          {draftOpen && (
            <div className="pe-pop" role="dialog" aria-label="Kelola draft">
              <div className="pe-pop-actions">
                <button className="btn-primary btn-sm" onClick={doSave}>Simpan draft</button>
                <button className="btn-sm" data-demo="export-json" onClick={doExportJson} title="Cadangan berkas untuk dipindah ke komputer lain">
                  <Icon name="download" /> Export JSON
                </button>
                <button className="btn-sm" onClick={() => importRef.current?.click()} title="Muat modul dari berkas cadangan">
                  <Icon name="upload" /> Import JSON
                </button>
                <button className="btn-sm btn-ghost" onClick={toggleManage} title="Mode kelola daftar draft (hapus & atur urutan)" style={{ marginLeft: 'auto' }}>
                  <Icon name={manage ? 'unlock' : 'lock'} /> Dev
                </button>
              </div>
              {(status || error) && (
                <p style={{ fontSize: 12, margin: '0 0 10px', color: error ? 'var(--danger)' : 'var(--success)', fontWeight: 500 }}>{error || status}</p>
              )}
              <div className="pe-pop-label">Buka draft lain</div>
              {daftarDraft}
            </div>
          )}
        </div>
        <input
          ref={importRef}
          type="file"
          accept="application/json,.json"
          onChange={doImportJson}
          style={{ display: 'none' }}
        />
      </div>

      <div className="pe-grid">
        {/* ---- Kiri: pratinjau, langsung jalan begitu tab dibuka ---- */}
        <div className="pe-frame">
          <div className="pe-bar">
            <div className="pe-seg" role="group" aria-label="Ukuran layar pratinjau">
              <button className={perangkat === 'laptop' ? 'on' : ''} aria-pressed={perangkat === 'laptop'} onClick={() => setPerangkat('laptop')}>Laptop</button>
              <button className={perangkat === 'hp' ? 'on' : ''} aria-pressed={perangkat === 'hp'} onClick={() => setPerangkat('hp')}>HP</button>
            </div>
            <span className="hint" style={{ marginLeft: 6 }}>
              {memuatPreview ? 'Menyiapkan pratinjau…' : 'Persis seperti yang akan dibuka peserta'}
            </span>
            <button className="btn-sm btn-ghost" data-demo="live-preview" onClick={doPreview} disabled={memuatPreview}
                    style={{ marginLeft: 'auto' }} title="Bangun ulang pratinjau dari isi modul terbaru">
              <Icon name="reset" /> Muat ulang
            </button>
            <button className="btn-sm btn-ghost" onClick={layarPenuh} disabled={!html} title="Buka pratinjau memenuhi layar">
              <Icon name="eye" /> Layar penuh
            </button>
          </div>
          <div className={`pe-stage${perangkat === 'hp' ? ' hp' : ''}`}>
            {html ? (
              <iframe ref={iframeRef} title="Pratinjau modul" srcDoc={html}
                      allow="autoplay; encrypted-media; picture-in-picture; clipboard-write; fullscreen" />
            ) : (
              <div className="pe-placeholder">
                {error && !memuatPreview
                  ? <><span style={{ color: 'var(--danger)' }}>Pratinjau gagal dibuat.</span><button className="btn-sm" onClick={doPreview}>Coba lagi</button></>
                  : <BarProgres label="Menyiapkan pratinjau modul…" kunci="pratinjau-modul" style={{ width: 320 }} />}
              </div>
            )}
          </div>
        </div>

        {/* ---- Kanan: ringkasan + cara kirim ---- */}
        <div className="pe-side">
          <div className="panel pe-card">
            <h4 className="pe-h">Ringkasan modul</h4>
            <div className="pe-stats">
              <div className="pe-stat"><b>{ringkas.halaman}</b><span>halaman</span></div>
              <div className="pe-stat"><b>{ringkas.soal}</b><span>soal kuis</span></div>
              <div className="pe-stat"><b>{ringkas.video}</b><span>video</span></div>
              <div className="pe-stat"><b>{jumlahArt}</b><span>blok Articulate</span></div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
              <span className={`pe-pill${module.trackActivity ? ' ok' : ''}`}>
                {module.trackActivity ? '● Pelacakan aktif' : '○ Pelacakan mati'}
              </span>
              {ringkas.refleksi > 0 && <span className="pe-pill ok"><Icon name="check" /> Ada refleksi</span>}
            </div>
          </div>

          <div className="panel pe-card">
            <h4 className="pe-h">Kirim modul</h4>
            <div className="pe-exp">
              <div className="pe-ico"><Icon name="upload" /></div>
              <div className="pe-exp-body">
                <div className="pe-exp-t">SCORM (.zip)</div>
                <div className="pe-exp-d">
                  Untuk diunggah ke KLC.
                  {jumlahArt > 0 && <> Termasuk {jumlahArt} blok Articulate ({totalArtMb.toFixed(0)}MB).</>}
                </div>
              </div>
              <button className="btn-sm" data-demo="export-scorm" onClick={doExportScorm} disabled={!!zip}>
                {zip ? 'Membungkus…' : 'Unduh'}
              </button>
            </div>
            <div className="pe-exp">
              <div className="pe-ico"><Icon name="file" /></div>
              <div className="pe-exp-body">
                <div className="pe-exp-t">HTML</div>
                <div className="pe-exp-d">
                  Satu berkas, bisa dibuka di browser mana saja.
                  {jumlahArt > 0 && <> Tanpa blok Articulate.</>}
                </div>
              </div>
              <button className="btn-sm" data-demo="export-html" onClick={doExport}>Unduh</button>
            </div>
            <div className="pe-exp">
              <div className="pe-ico"><Icon name="copy" /></div>
              <div className="pe-exp-body">
                <div className="pe-exp-t">Paket Modul</div>
                <div className="pe-exp-d">Gabungkan beberapa modul jadi satu dashboard.</div>
              </div>
              <button className="btn-sm" data-demo="export-paket" onClick={() => setPaketOpen(true)}>Pilih…</button>
            </div>

            {zip && (zip.fase === 'selesai'
              ? <p style={{ fontSize: 12.5, color: 'var(--success)', fontWeight: 500, margin: '10px 0 0' }}>{zip.pesan}</p>
              : <BarProgres key={zip.fase} label={zip.pesan} persen={zip.persen} kunci={`scorm-${zip.fase}`} kecil />)}
            {semat && <BarProgres label={`Menyematkan gambar (${semat.i}/${semat.total})…`} persen={semat.total ? (semat.i / semat.total) * 100 : 0} kecil />}
            {status && <p style={{ fontSize: 12.5, color: 'var(--success)', fontWeight: 500, margin: '10px 0 0' }}>{status}</p>}
            {error && <p style={{ fontSize: 12.5, color: 'var(--danger)', margin: '10px 0 0' }}>{error}</p>}
          </div>
        </div>
      </div>
      {tanyaDaurUlang && (
        <div className="pe-tanya-latar" onMouseDown={(e) => { if (e.target === e.currentTarget) tanyaDaurUlang(null); }}
             onKeyDown={(e) => { if (e.key === 'Escape') tanyaDaurUlang(null); }}>
          <div className="pe-tanya" role="dialog" aria-modal="true" aria-labelledby="pe-tanya-judul">
            <h3 id="pe-tanya-judul">Ini modul baru atau modul yang sama?</h3>
            <p className="hint" style={{ margin: '0 0 18px', fontSize: 13 }}>
              Judulnya berubah sejak terakhir diunduh.
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button onClick={() => tanyaDaurUlang('sama')}>Modul yang sama</button>
              <button className="btn-primary" autoFocus onClick={() => tanyaDaurUlang('baru')}>Modul baru</button>
            </div>
          </div>
        </div>
      )}
      {paketOpen && <PaketExportDialog onClose={() => setPaketOpen(false)} />}
    </div>
  );
}
