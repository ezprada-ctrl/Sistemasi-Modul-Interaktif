/* Paket untuk AI: SATU berkas Markdown berisi petunjuk analisis + kamus data +
   datanya sendiri (tabel CSV di dalam blok kode). Satu berkas, bukan CSV +
   berkas petunjuk terpisah, karena yang terpisah hampir pasti ada yang
   ketinggalan waktu diunggah ke AI - dan CSV tanpa petunjuk dibaca AI tanpa
   tahu apa arti kolomnya atau kesimpulan apa yang dicari.

   Dipakai dari tab Sesi Command Center (unduhPaketAI di CommandCenter.tsx).
   Sengaja TIDAK memuat arahan laporan ke wali program (keputusan penyusun). */

/* Batas ukuran data mentah yang ikut ditanam. Di atas ini berkasnya terlalu
   besar untuk ditempel ke kebanyakan AI; data mentah diganti catatan agar
   diunggah terpisah sebagai CSV. */
const MAKS_MENTAH = 3_000_000;

export interface BahanPaket {
  judul: string;
  slug: string;
  diunduh: string;            // tanggal-waktu lokal, sudah diformat
  sesiCsv: string;
  slideCsv: string;
  videoCsv: string;
  catatanCsv: string;
  refleksiCsv: string;
  mentahCsv: string;
  jumlahSesi: number;
  jumlahPeserta: number;
  terpotong: boolean;
}

/* toCsv menulis NIP sebagai ="1985..." supaya Excel tidak memangkas nol di
   depan. Untuk AI itu cuma derau, jadi dikembalikan ke teks biasa. */
const blok = (csv: string) => csv
  ? '```csv\n' + csv.replace(/^\uFEFF/, '').replace(/="([0-9]+)"/g, '"$1"') + '\n```'
  : '_(tidak ada data)_';

export function susunPaketAI(b: BahanPaket): string {
  const mentahMuat = b.mentahCsv && b.mentahCsv.length <= MAKS_MENTAH;
  const bagian: string[] = [];

  bagian.push(`# Paket analisis aktivitas modul: ${b.judul}

- Kode modul: \`${b.slug}\`
- Diunduh: ${b.diunduh}
- Cakupan: ${b.jumlahPeserta} peserta, ${b.jumlahSesi} sesi belajar
${b.terpotong ? '- **PERINGATAN: data terpotong** (melewati batas tarikan server). Sebutkan ini di awal jawaban dan jangan menyimpulkan seolah datanya lengkap.\n' : ''}
---

## Petunjuk untuk AI (baca dulu sebelum menganalisis)

Anda menerima rekaman aktivitas peserta pelatihan saat mengerjakan sebuah modul
e-learning interaktif (HTML/SCORM di LMS). Tugas Anda: menganalisis data di
bawah dan menyusun temuan yang bisa ditindaklanjuti oleh penyusun modul.

### Aturan analisis
1. Hitung dari data, jangan menebak. Setiap angka yang Anda sebut harus bisa
   ditelusuri ke tabel di bawah. Sebutkan jumlah data (n) untuk setiap temuan.
2. Bedakan **fakta** (terlihat langsung di data) dari **dugaan** (tafsiran).
   Tulis dugaan dengan kata "kemungkinan" dan sebutkan penjelasan lain yang
   masuk akal.
3. Penanda "pola tidak lazim" dan "teguran AI" adalah **indikasi, bukan bukti**
   kecurangan. Jangan menyebut peserta "curang" atau "memakai AI". Tulis
   "terindikasi" dan sarankan pengecekan.
4. Waktu baca yang sangat singkat bisa berarti melompati materi, tapi juga
   bisa berarti peserta mengulang modul atau sudah menguasai materinya.
   Lihat konteks (nilai kuis, jumlah sesi) sebelum menyimpulkan.
5. Gunakan Bahasa Indonesia yang mudah dipahami orang awam. Hindari istilah
   statistik tanpa penjelasan.

### Pertanyaan yang perlu dijawab
1. **Gambaran umum.** Berapa peserta yang menuntaskan seluruh slide? Berapa
   rata-rata dan sebaran waktu belajar (aktif di layar vs ditinggal)?
2. **Bagian materi yang bermasalah.** Slide mana yang paling sering dilewati
   terlalu cepat, paling lama dibaca, atau paling sering dikunjungi ulang?
   Apa kemungkinan penyebabnya (terlalu panjang, terlalu sulit, kurang menarik)?
3. **Video & konten interaktif.** Video mana yang jarang ditonton sampai
   selesai atau sering dilompati? Konten interaktif (accordion, tab, pop-up,
   objek Articulate) mana yang jarang dibuka?
4. **Kuis & knowledge check.** Soal mana yang paling sering dijawab salah?
   Apakah ada hubungan antara lama membaca slide terkait dengan benar/salahnya
   jawaban? Berapa peserta yang perlu lebih dari satu percobaan?
5. **Kesungguhan belajar.** Peserta mana yang perlu ditindaklanjuti:
   mengabaikan peringatan baca cepat, sering meninggalkan layar, gagal kuis,
   atau terindikasi pola tidak lazim / ditegur modul? Sebutkan alasannya per
   peserta.
6. **Isi catatan & refleksi peserta.** Kelompokkan isi tulisan peserta ke dalam
   tema-tema utama, sebutkan berapa peserta di tiap tema, dan kutip 1-2 contoh
   singkat. Tandai jawaban yang tampak ditempel atau sangat mirip antarpeserta.
7. **Saran perbaikan modul.** Berdasarkan temuan 2-6, apa 3-5 perbaikan paling
   berdampak untuk modul ini? Urutkan dari yang paling penting.

### Bentuk jawaban
- Mulai dengan **3-5 kesimpulan utama** dalam poin singkat.
- Lalu satu bagian per pertanyaan di atas, masing-masing dengan angka pendukung.
- Akhiri dengan **batasan data** (apa yang tidak bisa disimpulkan dari data ini).

---

## Kamus data

### A. Ringkasan per sesi
Satu baris = satu sesi belajar satu peserta (satu peserta bisa punya beberapa sesi).
- \`learner_id\` / \`learner_name\`: NIP dan nama peserta.
- \`mulai\`, \`selesai\`: waktu sesi; \`perangkat\`: jenis perangkat.
- \`durasi_menit\`: lama sesi total; \`durasi_tatap_layar_menit\`: menit benar-benar
  aktif di layar; \`durasi_ditinggal_menit\`: menit tab/jendela ditinggal.
- \`jumlah_slide_unik\` dibanding \`total_slide\`: seberapa tuntas materi dibuka.
- \`peringatan_baca_cepat\` / \`peringatan_detail\`: slide yang dilewati terlalu cepat.
- \`kuis_dijawab\`, \`kuis_gagal\`, \`kc_dijawab\`: kuis dan knowledge check.
- \`video_dimulai\`, \`video_rata_persen\`, \`video_detail\`: aktivitas menonton video.
- \`articulate_*\`: aktivitas pada objek Articulate/Storyline.
- \`pola_tidak_lazim\`: penilaian pola klik/ketikan (skor, alasan, ditandai). Alasan
  "Modul menegur peserta ..." berarti modul sudah menegur peserta di layar
  karena terindikasi dikerjakan AI/alat otomatis.
- Kolom berisi teks JSON (diawali \`{\` atau \`[\`) adalah rincian bertingkat.

### B. Rincian per slide
Satu baris = satu peserta x satu slide.
- \`kunjungan\`, \`total_menit\`, \`rata_menit\`, \`kunjungan_terlama_menit\`.
- \`ditandai_cepat\`: slide ini dilewati lebih cepat dari waktu baca wajar.

### C. Rincian per video
Satu baris = satu peserta x satu video.
- \`persen_terjauh\`: titik terjauh yang ditonton; \`dilewat\`: ada bagian yang
  dilompati; \`kecepatan_maks\`: kecepatan putar tertinggi.

### D. Catatan co-creation
Satu baris = satu catatan yang ditulis peserta pada slide tertentu.

### E. Jawaban refleksi
Satu baris = satu jawaban peserta pada satu pertanyaan refleksi.

### F. Data mentah (semua kejadian)
Satu baris = satu kejadian, diurutkan per sesi. \`event_type\` menunjukkan
jenisnya, rinciannya ada di kolom \`payload\` (JSON):
- \`session_start\` / \`session_end\`: awal dan akhir sesi.
- \`slide_view\`: satu kunjungan slide beserta lamanya.
- \`reading_warning\`: peringatan baca cepat muncul / diabaikan.
- \`interaction\`: membuka konten interaktif (accordion, tab, pop-up, diagram).
- \`video_progress\`: kemajuan menonton video.
- \`articulate_aktif\` / \`articulate_selesai\`: aktivitas objek Articulate.
- \`kc_answer\`: jawaban knowledge check.
- \`quiz_answer\` / \`quiz_submit\` / \`quiz_retry\`: jawaban, penyerahan, dan
  pengulangan kuis dalam modul.
- \`cocreation_note\`: catatan peserta.
- \`pola_interaksi\`: angka kumulatif pola klik/ketikan (dipakai untuk penanda
  pola tidak lazim).
- \`teguran_ai\` / \`teguran_ai_respon\`: modul menegur peserta karena
  terindikasi AI, dan respons peserta atas teguran itu.
Data mentah adalah sumber paling lengkap: tabel A-C dihitung dari sini. Pakai
untuk analisis yang tidak tersedia di tabel lain, misalnya urutan belajar,
pola per jam, atau kaitan lama baca dengan jawaban kuis.

---

## Data`);

  bagian.push(`### A. Ringkasan per sesi\n\n${blok(b.sesiCsv)}`);
  bagian.push(`### B. Rincian per slide\n\n${blok(b.slideCsv)}`);
  bagian.push(`### C. Rincian per video\n\n${blok(b.videoCsv)}`);
  bagian.push(`### D. Catatan co-creation\n\n${blok(b.catatanCsv)}`);
  bagian.push(`### E. Jawaban refleksi\n\n${blok(b.refleksiCsv)}`);
  bagian.push(mentahMuat
    ? `### F. Data mentah (semua kejadian)\n\n${blok(b.mentahCsv)}`
    : b.mentahCsv
      ? `### F. Data mentah (semua kejadian)\n\n_Data mentah terlalu besar untuk dimuat di berkas ini. Unduh "CSV mentah (semua event)" dari Command Center dan unggah bersama berkas ini bila analisis memerlukannya._`
      : `### F. Data mentah (semua kejadian)\n\n_(tidak ada data)_`);

  return bagian.join('\n\n') + '\n';
}
