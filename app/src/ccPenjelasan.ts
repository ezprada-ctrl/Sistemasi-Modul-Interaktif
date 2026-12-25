import { useSyncExternalStore } from 'react';
import type { PanduanCC } from './api';

/* SATU-SATUNYA sumber teks penjelasan Command Center. Popup (Jelas /
   TombolJelas) dan panduan "Cara baca tabel" sama-sama membaca dari sini,
   jadi keduanya tidak bisa bercerita beda.

   Isinya WAJIB ikut berubah kalau cara hitung di activity_store.py atau
   shell-template.html berubah.

   `kunci` jangan diganti: suntingan yang tersimpan di server dicocokkan lewat
   kunci itu. Ganti kunci = suntingan untuk titik itu tidak terpakai lagi. */

export interface Titik { kunci: string; nama: string; apa: string; kapan: string }
export interface Kenapa { kunci: string; judul: string; isi: string }

const t = (kunci: string, nama: string, apa: string, kapan = ''): Titik => ({ kunci, nama, apa, kapan });

export const KELOMPOK: { judul: string; butir: Titik[] }[] = [
  { judul: 'Daftar modul', butir: [
    t('modul-terekam', 'Kotak: Modul terekam',
      'Jumlah modul yang aktivitas pesertanya sudah masuk ke sini.'),
    t('aktif7', 'Kotak: Aktif 7 hari terakhir',
      'Jumlah modul yang dibuka peserta dalam 7 hari terakhir.'),
    t('total-sesi', 'Kotak: Total sesi',
      'Jumlah semua pembukaan modul; satu kali buka sampai ditutup = satu sesi.',
      'Jangan dibaca sebagai jumlah orang, karena satu orang bisa membuka berkali-kali.'),
    t('slug', 'Kotak: Slug bentrok',
      'Jumlah kode modul (slug) yang dipakai lebih dari satu modul.',
      'Kalau bukan 0, cari baris bertanda ⚠ merah di daftar.'),
    t('segitiga', '⚠ merah di nama modul',
      'Kode modul ini dipakai beberapa modul berbeda, biasanya karena project lama diisi ulang.',
      'Saat export pilih “Modul baru”, atau gandakan project di menu Draft.'),
    t('baris-modul', 'Angka di baris modul',
      'Berapa kali modul dibuka, oleh berapa orang, dan kapan terakhir dibuka.'),
  ] },
  { judul: 'Per Modul', butir: [
    t('k-peserta', 'Kotak: Peserta',
      'Jumlah orang, dihitung dari NIP.',
      'Angka sesi di bawahnya bisa lebih besar, karena satu orang bisa membuka beberapa kali.'),
    t('k-tuntas', 'Kotak: Materi tuntas',
      'Jumlah peserta yang membuka semua halaman dalam satu kali buka.',
      'Yang mencicil dalam beberapa sesi belum terhitung di sini, jadi cek juga tab Per Peserta.'),
    t('k-perlu', 'Kotak: Perlu ditindaklanjuti',
      'Jumlah peserta yang punya minimal satu tanda untuk dicek.',
      'Tandanya: mengabaikan peringatan, ditinggal lebih dari 10 menit, gagal kuis, video di bawah 20%, video dilompati atau dipercepat, atau 🤖 cek.'),
    t('k-tatap', 'Kotak: Rata-rata tatap layar',
      'Rata-rata menit tiap peserta benar-benar membuka modul di layar.'),
    t('peserta', 'Peserta',
      'Nama dan NIP; orang dibedakan dari NIP, bukan dari nama.'),
    t('modul-m', 'Modul',
      'Judul modul pada sesi itu.',
      'Kolom ini hanya muncul kalau judul yang terekam berbeda-beda.'),
    t('sumber', 'Sumber',
      'Asal nama dan NIP: “scorm” dari akun LMS, “manual” diketik sendiri oleh peserta.',
      'Kolom ini muncul kalau asalnya campur; NIP yang “manual” perlu dicek salah ketiknya.'),
    t('mulai', 'Mulai',
      'Tanggal dan jam modul dibuka pada sesi itu.'),
    t('tatap', 'Tatap Layar',
      'Berapa menit modul terbuka di layar dan masih ada gerakan.',
      'Ini bukti modulnya dibuka, belum bukti pesertanya paham.'),
    t('ditinggal', 'Ditinggal',
      'Berapa menit modul terbuka tetapi tidak dilihat, karena pindah tab atau diam terlalu lama.',
      'Lebih dari 10 menit diberi tanda ⚠.'),
    t('slide', 'Slide',
      'Berapa halaman berbeda yang dibuka, dari semua halaman materi.',
      'Kalau tidak penuh, ada halaman yang tidak pernah dibuka.'),
    t('interaksi', 'Interaksi',
      'Berapa kali peserta membuka isi tersembunyi, seperti kartu lipat, tab, alur, dan jendela penjelasan.',
      'Angka 0 itu wajar kalau modulnya tidak punya bagian seperti itu.'),
    t('kuis', 'Kuis',
      'Berapa kali peserta gagal saat mengirim kuis, bukan nilainya.',
      'Angka 0 bisa berarti tidak pernah gagal, bisa juga belum mengerjakan.'),
    t('kc', 'Knowledge Check',
      'Jawaban benar dari semua jawaban di latihan singkat dalam materi.',
      'Kalau soalnya boleh dicoba lagi, setiap percobaan ikut dihitung.'),
    t('video', 'Video',
      'Berapa video yang diputar, dan rata-rata sampai mana videonya berjalan.',
      'Angka 100% belum tentu ditonton utuh, jadi klik angkanya untuk melihat rincian.'),
    t('art', 'Articulate',
      'Berapa konten Articulate yang selesai, dari semua konten Articulate di modul.'),
    t('catatan-m', 'Catatan',
      'Berapa catatan Co-creation yang ditulis atau diubah pada sesi itu.',
      'Catatan yang belakangan dihapus bisa masih terhitung; jumlah terakhirnya ada di tab Per Peserta.'),
    t('peringatan', 'Peringatan',
      'Berapa kali peserta diingatkan karena membaca terlalu cepat sebelum kuis.',
      'Perhatikan yang bertuliskan “diabaikan”: peserta tetap lanjut tanpa membaca ulang.'),
    t('uji', 'Tombol “tandai uji”',
      'Mengeluarkan sesi percobaan dari semua hitungan.',
      'Datanya tidak dihapus dan bisa dikembalikan lewat “Data uji”.'),
    t('data-uji', 'Tombol “Data uji”',
      'Daftar sesi yang sudah Anda tandai sebagai percobaan.',
      'Buka ini kalau ada sesi yang salah ditandai.'),
  ] },
  { judul: 'Per Peserta', butir: [
    t('kolom-sama', 'Kolom yang sama dengan Per Modul',
      'Artinya sama, tetapi angkanya dijumlah dari semua modul yang dibuka orang itu.'),
    t('p-tuntas', 'Kotak: Materi tuntas',
      'Jumlah peserta yang sudah membuka semua halaman di semua modul yang mereka buka.',
      'Modul yang belum pernah dibuka tidak ikut diperiksa.'),
    t('modul-p', 'Modul',
      'Berapa modul yang pernah dibuka peserta ini, beserta judulnya.'),
    t('nilai-modul', 'Nilai per Modul',
      'Nilai kuis di tiap modul, diambil dari percobaan tertinggi.',
      'Kuis yang belum dikerjakan tidak dihitung, jadi LULUS belum tentu semua kuisnya sudah selesai.'),
    t('lewat', '✓ LEWAT',
      'Semua kuis yang dikerjakan di modul itu hanya syarat untuk lanjut, jadi tidak ada angka nilainya.'),
    t('sesi', 'Sesi',
      'Berapa kali peserta membuka modul, dijumlah dari semua modulnya.'),
    t('catatan-p', 'Catatan',
      'Berapa catatan Co-creation milik peserta yang masih ada.'),
  ] },
  { judul: 'Tanda dan angka kecil', butir: [
    t('strip', '—',
      'Tidak diketahui, atau memang tidak ada di modul itu.',
      'Jangan dibaca sebagai nol.'),
    t('nol', '0 abu-abu',
      'Sudah dihitung dan hasilnya nol.'),
    t('kunjungan', '“n kunjungan”',
      'Berapa kali halaman dibuka, termasuk kembali ke halaman yang sama.',
      'Jauh lebih besar dari jumlah halaman berarti banyak bolak-balik.'),
    t('a-tinggal', '⚠ di Ditinggal',
      'Modul dibiarkan terbuka lebih dari 10 menit tanpa dilihat.'),
    t('bintang', '* di Ditinggal',
      'Sebagian sesi tidak bisa dihitung karena modul ditutup paksa.',
      'Angka sebenarnya mungkin lebih besar.'),
    t('strip-tinggal', '— di Ditinggal',
      'Tidak bisa dihitung karena modul ditutup paksa.',
      'Bukan berarti peserta tidak pernah meninggalkan modul.'),
    t('a-video', '⚠ di Video',
      'Rata-rata videonya berjalan kurang dari 20%.',
      'Kemungkinan dibuka lalu langsung ditinggal.'),
    t('lompat', '⏭ dilewat',
      'Ada bagian video yang dilompati dan belum pernah dilihat.'),
    t('cepat', '⚡ dipercepat',
      'Video ditonton lebih cepat dari kecepatan normal.'),
    t('m-aktif', '“n m aktif” di Articulate',
      'Berapa menit peserta aktif di dalam konten Articulate.'),
    t('klik-objek', '“x/y klik objek”',
      'Jumlah klik di dalam Articulate, dibanding jumlah objek yang bisa diklik.',
      'Klik ulang ikut dihitung, jadi angka kiri bisa lebih besar.'),
    t('a-art', '⚠ di Articulate',
      'Kurang dari separuh objek yang pernah dibuka.'),
    t('a-nama', '⚠ di samping nama',
      'Satu NIP tercatat dengan beberapa nama.',
      'Biasanya beda ketikan, tetapi bisa juga NIP salah atau dipakai dua orang.'),
    t('robot', '🤖 cek',
      'Cara mengeklik atau mengisi tidak lazim untuk manusia, atau peserta pernah ditegur modul karena terindikasi AI.',
      'Ini bahan pengecekan, bukan bukti kecurangan.'),
    t('abai', '“(n diabaikan)”',
      'Berapa peringatan yang dijawab dengan tetap lanjut ke kuis.',
      'Ini tanda kuat bahwa materinya tidak dibaca.'),
  ] },
  { judul: 'Nilai Aktivitas', butir: [
    t('na-tombol', 'Tombol “Lihat Nilai Aktivitas”',
      'Menampilkan nilai kesungguhan tiap peserta di tiap modul.',
      'Peserta tanpa NIP tidak ikut.'),
    t('na-orang', 'Nama, NIP, Modul',
      'Satu baris untuk satu peserta di satu modul.',
      'Orang yang sama muncul lagi di modul lainnya.'),
    t('na-nilai', 'Nilai Aktivitas',
      'Nilai 0–100 untuk kesungguhan mengikuti modul, bukan nilai kepandaian.',
      'Untuk modul yang di-export sebelum 21 Desember 2026, sebagian bagian tidak ikut dinilai.'),
    t('na-tinjau', 'Perlu Ditinjau',
      '“YA” artinya peserta punya tanda 🤖 cek di modul itu.',
      'Lihat alasannya di kolom Rincian sebelum menyimpulkan.'),
    t('na-rincian', 'Rincian',
      'Asal nilainya: skor tiap bagian, bobotnya, bonus, dan potongannya.'),
  ] },
  { judul: 'Co-creation', butir: [
    t('c-peserta', 'Tombol “Per Peserta”',
      'Mengelompokkan catatan menurut penulisnya, dari yang paling banyak menulis.'),
    t('c-slide', 'Tombol “Per Slide”',
      'Mengelompokkan catatan menurut halaman, mengikuti urutan materi.',
      'Pakai ini untuk mencari bagian yang banyak ditanyakan.'),
    t('c-angka', '“n catatan · n peserta”',
      'Jumlah catatan yang masih ada, dan jumlah orang yang menulisnya.'),
    t('c-ramai', '“Paling banyak dicatat”',
      'Halaman dengan catatan terbanyak.',
      'Cocok dijadikan bahan diskusi kelas.'),
    t('c-bentrok', '⚠ slug bentrok',
      'Catatannya bisa bercampur dari beberapa modul yang memakai kode sama.'),
    t('c-csv', 'CSV catatan',
      'Semua catatan yang sedang tampil, satu baris per catatan.'),
  ] },
  { judul: 'Refleksi', butir: [
    t('r-jumlah', '“n peserta · n poin”',
      'Jumlah orang yang sudah mengirim refleksi, dan jumlah pertanyaannya.',
      'Peserta yang belum mengirim tidak ada di tabel ini.'),
    t('r-orang', 'NIP dan Nama',
      'Peserta yang mengirim refleksi.'),
    t('r-waktu', 'Waktu kirim',
      'Kapan refleksinya dikirim.',
      'Kalau modul punya beberapa refleksi, yang tampil waktu paling akhir.'),
    t('r-poin', 'Kolom R1, R2, dan seterusnya',
      'Jawaban peserta untuk pertanyaan di judul kolom.',
      'Kalau dikirim lebih dari sekali, yang dipakai kiriman pertama.'),
    t('r-kosong', '“tidak dijawab”',
      'Peserta mengirim refleksi, tetapi pertanyaan ini tidak ada jawabannya.'),
    t('r-excel', 'Unduh Excel',
      'Semua jawaban refleksi modul ini dalam tiga lembar: per peserta, per pertanyaan, dan rekap pilihan.'),
  ] },
  { judul: 'Tombol unduh', butir: [
    t('u-ai', 'Paket untuk AI (.md)',
      'Satu berkas berisi data modul ini dan petunjuk analisisnya, siap diunggah ke AI.',
      'Nama peserta ada di dalamnya, dan akun uji sudah dikeluarkan.'),
    t('u-excel', 'Excel (.xlsx)',
      'Angka lengkap modul ini, satu baris per peserta, ditambah kondisi tiap halaman dan soal.',
      'Akun uji dikeluarkan, jadi jumlah pesertanya bisa berbeda dari layar.'),
    t('u-samar', 'Samarkan NIP',
      'Mengganti NIP dengan NIP samaran di Paket untuk AI dan Excel.',
      'Nama tetap terlihat, dan berkas “Kunci NIP” yang ikut terunduh jangan diunggah ke AI.'),
    t('u-sesi', 'CSV ringkasan per sesi',
      'Isi tabel Per Modul, satu baris per sesi.'),
    t('u-mentah', 'CSV mentah',
      'Semua catatan aktivitas modul ini, belum diolah.',
      'Sesi uji masih ada di dalamnya, jadi jangan langsung dipakai menghitung.'),
    t('u-peserta', 'CSV rekap per peserta',
      'Isi tabel Per Peserta, ditambah menit dan nilai tiap modul.'),
    t('u-slide', 'CSV rincian per slide',
      'Berapa kali dan berapa menit tiap peserta membuka tiap halaman.'),
    t('u-video', 'CSV rincian per video',
      'Sampai mana tiap peserta menonton tiap video, termasuk yang dilompati dan dipercepat.'),
    t('u-html', 'CSV rincian HTML bebas',
      'Aktivitas peserta di konten HTML bebas: lama dibuka, yang dicoba, dan isiannya.',
      'Aktivitas ini tidak punya kolom di tabel; tempatnya hanya di unduhan dan Nilai Aktivitas.'),
    t('u-nilai', 'Excel Nilai Aktivitas',
      'Nilai Aktivitas semua peserta dalam lima kolom, siap dipakai di kertas kerja.'),
  ] },
];

export const KENAPA: Kenapa[] = [
  { kunci: 'kenapa-tatap', judul: 'Tatap Layar dan Ditinggal',
    isi: 'Kalau yang dipakai total waktu terbuka, modul yang ditinggal makan siang akan terlihat paling rajin. Diam baru dianggap pergi setelah 4 menit ditambah waktu baca halaman itu. Patokan 4 menit mengikuti riset Hubstaff, yang menyebut 3–5 menit masih wajar.' },
  { kunci: 'kenapa-cepat', judul: 'Peringatan membaca cepat',
    isi: 'Terlalu cepat berarti kurang dari separuh waktu baca wajar, dengan patokan 238 kata per menit (Brysbaert, 2019). Peringatan hanya muncul sekali untuk tiap bagian.' },
  { kunci: 'kenapa-kuis', judul: 'Kuis menampilkan jumlah gagal',
    isi: 'Nilai dari beberapa percobaan kalau digabung menghasilkan angka yang tidak pernah terjadi. Gagal 2/5 lalu lulus 5/5 akan terbaca 7/10.' },
  { kunci: 'kenapa-nilai', judul: 'Nilai per Modul memakai yang tertinggi',
    isi: 'Mengikuti kebijakan kantor: percobaan yang lebih jelek tidak menurunkan nilai. Tiap kuis bobotnya sama, berapa pun jumlah soalnya.' },
  { kunci: 'kenapa-aktivitas', judul: 'Nilai Aktivitas',
    isi: 'Bobot awal: konten HTML 30, video 25, Articulate 25, membaca halaman 20, menu interaktif 15, refleksi 15, latihan singkat 10. Bobot bisa diubah penyusun, dan yang tidak ada di modul dibagi ke bagian lain. Menulis catatan bersama menambah 5. Tetap lanjut setelah diingatkan mengurangi 5 per kali (paling banyak 15). Teguran AI mengurangi 10, 20, atau 30.' },
  { kunci: 'kenapa-html', judul: 'Konten HTML bebas',
    isi: 'Yang dinilai: cukup lama dibuka, digulir sampai mana, dan berapa bagian yang dicoba. Patokan waktu bacanya sama dengan halaman biasa.' },
  { kunci: 'kenapa-robot', judul: '🤖 cek',
    isi: 'Satu tanda lemah, seperti jawaban hasil tempel, tidak cukup memunculkannya. Butuh tanda yang kuat atau beberapa tanda sekaligus, supaya tidak menuduh sembarangan.' },
  { kunci: 'kenapa-uji', judul: 'Sesi uji',
    isi: 'Sesi yang ditandai uji atau memakai Dev Mode dikeluarkan dari semua rekap. Tujuannya supaya penyusun yang mencoba modul tidak terhitung sebagai peserta.' },
];

/* ---- suntingan dari server ----
   Yang disimpan cuma titik yang BERBEDA dari bawaan, jadi perbaikan teks bawaan
   di kemudian hari tetap sampai ke titik yang tidak pernah disunting. */
export interface Suntingan {
  titik: Record<string, { apa: string; kapan: string }>;
  kenapa: Record<string, string>;
}
export const KOSONG: Suntingan = { titik: {}, kenapa: {} };

let suntingan: Suntingan = KOSONG;
const pendengar = new Set<() => void>();
export function pasangSuntingan(s: Suntingan) { suntingan = s; pendengar.forEach(f => f()); }
const langganan = (f: () => void) => { pendengar.add(f); return () => { pendengar.delete(f); }; };
export const useSuntingan = () => useSyncExternalStore(langganan, () => suntingan);

const TITIK = new Map(KELOMPOK.flatMap(g => g.butir).map(x => [x.kunci, x]));

export function teksTitik(kunci: string, s: Suntingan): Titik | undefined {
  const x = TITIK.get(kunci);
  return x && { ...x, ...s.titik[kunci] };
}
export const teksKenapa = (k: Kenapa, s: Suntingan) => s.kenapa[k.kunci] ?? k.isi;

/* Data panduan lama (sebelum ada kunci) tidak punya `kunci`, jadi terlewat
   dengan sendirinya. Penjelasan yang dikosongkan dianggap kembali ke bawaan. */
export function bacaSuntingan(p: PanduanCC | null): Suntingan {
  const s: Suntingan = { titik: {}, kenapa: {} };
  for (const k of p?.kolom || []) {
    if (k?.kunci && TITIK.has(k.kunci) && k.arti?.trim()) s.titik[k.kunci] = { apa: k.arti, kapan: k.curiga || '' };
  }
  for (const k of p?.keputusan || []) {
    if (k?.kunci && k.isi?.trim()) s.kenapa[k.kunci] = k.isi;
  }
  return s;
}

/* Bentuk "keputusan" + "kolom" karena cuma itu yang diterima server. Butir di
   server yang tidak dikenali (panduan lama tanpa kunci) DIBAWA SERTA: menyimpan
   menimpa seluruh dokumen, jadi kalau tidak ikut dikirim, data itu hilang. */
export function susunSimpanan(s: Suntingan, diServer: PanduanCC | null): PanduanCC {
  const kunciKenapa = new Set(KENAPA.map(k => k.kunci));
  const kolom = (diServer?.kolom || []).filter(k => !k?.kunci || !TITIK.has(k.kunci));
  const keputusan = (diServer?.keputusan || []).filter(k => !k?.kunci || !kunciKenapa.has(k.kunci));
  for (const [kunci, x] of TITIK) {
    const b = s.titik[kunci];
    const apa = b?.apa.trim(), kapan = b?.kapan.trim();
    if (b && apa && (apa !== x.apa || kapan !== x.kapan)) kolom.push({ kunci, nama: x.nama, arti: apa, curiga: kapan });
  }
  for (const k of KENAPA) {
    const isi = s.kenapa[k.kunci]?.trim();
    if (isi && isi !== k.isi) keputusan.push({ kunci: k.kunci, judul: k.judul, isi });
  }
  return { keputusan, kolom };
}

/* Tanda yang berulang di tiap baris (0, —, "n kunjungan") bisa disorot dan
   disentuh di semua baris, tapi cuma yang PERTAMA per tabel yang ikut urutan
   tombol Tab. Kalau semuanya ikut, melewati tabel 30 peserta butuh ratusan Tab.
   Panggil langsung saat menyusun baris, jangan di dalam komponen anak. */
export function buatSekali() {
  const sudah = new Set<string>();
  return (kunci: string) => !sudah.has(kunci) && !!sudah.add(kunci);
}
