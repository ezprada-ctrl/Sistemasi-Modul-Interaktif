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
  htmlCsv: string;            // aktivitas di blok HTML bebas (rincian.html)
  catatanCsv: string;
  refleksiCsv: string;
  nilaiCsv: string;           // Nilai Aktivitas per peserta (ccNilai), termasuk rincian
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
7. **Saran perbaikan modul.** Berdasarkan temuan 2-10, apa 3-5 perbaikan paling
   berdampak untuk modul ini? Urutkan dari yang paling penting.
8. **Peta halaman.** Dari tabel B (dan \`slide_view\` di data mentah bila perlu),
   golongkan setiap slide ke salah satu kategori berikut, lalu sajikan sebagai
   tabel: Slide | Peserta yang membuka | Median menit aktif | % peserta
   \`ditandai_cepat\` | Rata-rata kunjungan | Kategori | Alasan singkat.
   - **Disukai**: waktu aktif wajar sampai lama, jarang \`ditandai_cepat\`, dan
     dikunjungi ulang secara sukarela (kunjungan > 1 tanpa tanda bingung).
   - **Dilewati**: banyak peserta \`ditandai_cepat\` atau waktu aktif jauh di
     bawah slide lain.
   - **Membingungkan**: waktu aktif sangat lama, banyak kunjungan ulang, dan
     (bila ada) latihan singkat/kuis terkait sering salah.
   - **Biasa**: tidak menonjol. Slide dengan sedikit peserta (n < 5) beri tanda
     "data sedikit", jangan dikategorikan tegas.
   Kategori ini tafsiran, bukan fakta: sebutkan angka yang mendasarinya.
9. **Pola video.** Dari tabel C: (a) **titik lompat bersama**, yaitu rentang
   menit:detik di \`titik_lompat\` yang tumpang-tindih pada banyak peserta (sebut
   rentangnya dan jumlah peserta); (b) video yang paling sering **ditonton
   ulang** (\`ditonton_ulang\` > 0); (c) berapa peserta yang **tontonan
   pertamanya utuh** per video. Lompatan saat menonton ulang tidak dihitung
   sebagai pelanggaran.
10. **Nilai Aktivitas & peserta Perlu Ditinjau.** Dari tabel F:
    - Ringkas sebaran Nilai Aktivitas (terendah, median, tertinggi, berapa
      peserta di bawah 60) dan komponen mana yang paling sering menurunkannya
      (lihat \`rincian_komponen\` dan \`pengurang\`).
    - Daftar semua peserta yang \`perlu_ditinjau\` = YA, dalam tabel: Nama | NIP |
      Nilai Aktivitas | Alasan (dari \`alasan_ditinjau\`, ditulis ulang dengan
      bahasa awam) | Saran pengecekan. Ingat aturan 3: indikasi, bukan bukti.
    - **JANGAN menghitung ulang Nilai Aktivitas.** Angka di tabel F adalah angka
      resmi yang juga tampil di Command Center dan di layar peserta. Kalau
      menurut Anda ada yang janggal, tulis sebagai catatan, angkanya tetap.
    - Di akhir jawaban, siapkan **tabel siap tempel ke Excel** dalam satu blok
      kode, kolom dipisah TAB, satu baris judul lalu satu baris per peserta,
      tepat lima kolom berurutan: Nama, NIP, Modul, Nilai Aktivitas, Perlu
      Ditinjau. NIP ditulis utuh (jangan dibulatkan atau diberi notasi
      ilmiah). Perlu Ditinjau berisi "YA" atau kosong.

11. **Konten HTML bebas & atensi peserta** (lewati bila tabel G kosong). Dari
    tabel G: per blok, berapa peserta yang membukanya, median \`menit_tampil\`
    dibanding \`menit_baca_wajar\`, sebaran \`status_baca\` (Terlalu cepat /
    Wajar / Lama), median \`persen_terlihat\`, total \`pindah_tab\` dan
    \`ditinggal_diam\`, rata-rata persen elemen dicoba, berapa yang melapor
    selesai dan sebaran \`skor_dari_html\`. **Bandingkan atensinya dengan
    slide biasa**: persen peserta yang membaca wajar di blok HTML vs persen
    yang tidak ditandai cepat di slide biasa (tabel B), dan pindah tab/diam per
    menit. Simpulkan dengan hati-hati apakah konten HTML tampak menahan atensi
    lebih baik, sama, atau lebih buruk (sebut jumlah blok & peserta; ini
    pengamatan, bukan uji sebab-akibat). Baca
    \`isian\` dan \`catatan_html\` seperti jawaban refleksi: kelompokkan jawaban
    yang sering muncul dan tandai jawaban yang kosong atau tampak asal.
    Sebutkan elemen yang paling jarang dicoba (dari \`elemen_yang_dicoba\`).

### Bentuk jawaban
- Mulai dengan **3-5 kesimpulan utama** dalam poin singkat.
- Lalu satu bagian per pertanyaan di atas, masing-masing dengan angka pendukung.
- Akhiri dengan **batasan data** (apa yang tidak bisa disimpulkan dari data ini),
  lalu tabel siap tempel ke Excel dari pertanyaan 10.

### Istilah (pakai persis seperti ini, sama dengan yang tampil di modul dan Command Center)
- **Nilai Aktivitas**: angka 0-100 per peserta per modul. Bukan nilai kuis.
- **Komponen Nilai Aktivitas**: Membaca halaman, Menu interaktif, Menonton
  video, Konten Articulate, Latihan singkat, Refleksi, Konten HTML interaktif.
- **Bonus**: tambahan +5 karena ikut menulis catatan bersama.
- **Pengurang**: potongan karena memaksa lanjut padahal diingatkan, atau
  ditegur karena terindikasi AI.
- **Perlu Ditinjau**: tanda untuk penyelenggara (tidak ditampilkan ke peserta).
- **Latihan singkat** = knowledge check (KC). **Catatan bersama** = catatan
  co-creation. **Tontonan pertama**, **ditonton ulang**, **titik lompat**:
  lihat kamus tabel C.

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
- \`tontonan_pertama_utuh\`: YA = tontonan pertama sampai ujung tanpa melompat.
- \`ditonton_ulang\`: berapa kali video ditonton ulang SESUDAH tontonan pertama
  selesai. Tanda positif (videonya dianggap layak ditonton lagi); lompatan di
  tontonan ulang tidak dihitung sebagai pelanggaran.
- \`titik_lompat\`: bagian yang dilompati di tontonan pertama, format
  menit:detik (mis. "1:20-3:05"). Bagian yang sering dilompati banyak peserta
  = kandidat bagian video yang membosankan.
- \`durasi_video_menit\`: panjang video.

### D. Catatan co-creation
Satu baris = satu catatan yang ditulis peserta pada slide tertentu.

### E. Jawaban refleksi
Satu baris = satu jawaban peserta pada satu pertanyaan refleksi.

### F. Nilai Aktivitas
Satu baris = satu peserta (ber-NIP) x satu modul, semua sesinya digabung.
Angka resmi; sama dengan tombol "Excel Nilai Aktivitas" dan tabel "Lihat
Nilai Aktivitas" di Command Center. Jangan dihitung ulang.
- \`nama\`, \`nip\`, \`modul\` (judul), \`slug\` (kode modul).
- \`nilai_aktivitas\`: 0-100.
- \`perlu_ditinjau\`: "YA" bila pola klik/ketikan terindikasi AI atau peserta
  pernah ditegur modul; kosong bila tidak. Hanya untuk penyelenggara.
- \`rincian_komponen\`: skor 0-100 tiap komponen beserta bobotnya, mis.
  "Membaca halaman 85 (bobot 20%)". Bobot bawaan: Membaca halaman 20, Menu
  interaktif 15, Menonton video 25, Konten Articulate 25, Latihan singkat 10,
  Refleksi 15, Konten HTML interaktif 30 (terbesar). Komponen yang tidak ada di modul dibuang dan bobotnya dibagi
  ulang (jadi bobot di sini sudah disesuaikan), penyusun juga bisa mengubah
  bobot per modul.
  - Membaca halaman: porsi slide yang dibaca minimal separuh waktu baca wajar.
  - Menu interaktif: porsi menu interaktif yang dibuka.
  - Menonton video: rata-rata semua video modul, dari tontonan pertama
    (bagian yang dilompati dikurangi, putar sangat cepat dipotong); ditonton
    ulang +10.
  - Konten Articulate: 100 hanya bila semua objek dicoba DAN konten selesai.
  - Latihan singkat: porsi latihan yang dijawab (bukan benar-salahnya).
  - Konten HTML interaktif: semua blok dinilai, termasuk yang cuma tampilan.
    BACA = waktu tampil dibanding separuh waktu baca wajar (238 kata/menit,
    minimal 5 detik), dikali bagian yang digulir. COBA = 1 bila HTML melapor
    selesai, selain itu porsi tombol/isian yang dicoba. Skor = BACA (tanpa
    elemen) atau rata-rata BACA dan COBA.
  - Refleksi: terkirim = 100; sebagian besar ditempel = 50; isian rata-rata
    kurang dari 5 kata = dikali 0,6.
- \`bonus\`: +5 bila ikut menulis catatan bersama.
- \`pengurang\`: mis. "-5 Memaksa lanjut padahal diingatkan (1 kali)" (−5 per
  kali, maks −15) atau "-10 Ditegur karena terindikasi AI (1 kali)" (−10/−20/−30).
- \`alasan_ditinjau\`: alasan teknis tanda Perlu Ditinjau.
- Catatan: modul yang dibuat/di-export sebelum 21 Des 2026 belum mengirim
  jumlah latihan, jumlah refleksi, dan waktu baca wajar per slide. Untuk modul
  seperti itu Nilai Aktivitas dihitung dari komponen yang terekam saja, jadi
  kurang akurat sampai modulnya di-export ulang. Sebutkan ini di batasan data
  bila \`rincian_komponen\` tidak memuat Latihan singkat/Refleksi padahal modul
  punya keduanya.

### G. Aktivitas konten HTML bebas
Satu baris = satu peserta x satu blok HTML bebas (kode HTML yang ditempel
penyusun: kuis, simulasi, game, formulir buatan sendiri).
- \`menit_tampil\`: berapa lama konten itu benar-benar terlihat di layar peserta
  (tab aktif, tidak diam lebih dari 4 menit).
- \`jumlah_kata\`, \`menit_baca_wajar\` (238 kata/menit), \`rasio_wajar\`
  (tampil ÷ wajar), \`status_baca\`: Terlalu cepat (< separuh wajar), Wajar,
  Lama (> 3x wajar; bisa ditinggal, bisa juga sedang mengerjakan kuis di dalamnya).
- \`persen_terlihat\`: bagian terjauh konten yang pernah masuk layar (digulir).
- \`pindah_tab\`, \`ditinggal_diam\`: berapa kali peserta pindah tab saat
  konten ini terlihat, dan berapa kali diam lebih dari 4 menit di depannya.
- \`klik\`: jumlah klik di dalam konten itu.
- \`elemen_dicoba\` dari \`elemen_total\` (\`persen_dicoba\`): tombol, isian,
  pilihan, tautan yang pernah dicoba. Total dibaca dari kode HTML-nya dan dari
  tampilan saat dibuka (elemen yang dibuat script ikut terhitung).
- \`isian\`: JSON {label: jawaban terakhir peserta} untuk kotak isian, pilihan,
  dan centang di dalam HTML itu (kata sandi tidak pernah direkam).
- \`selesai\`, \`skor_dari_html\`: dilaporkan sendiri oleh HTML-nya lewat
  TEMPA.selesai(skor, maks). Kosong bila HTML-nya tidak memanggilnya.
- \`catatan_html\`: laporan bebas dari HTML lewat TEMPA.catat(nama, data).
- \`elemen_yang_dicoba\`: daftar elemen yang disentuh peserta.

### H. Data mentah (semua kejadian)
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
- \`html_aktif\` / \`html_catat\` / \`html_selesai\`: aktivitas di konten HTML
  bebas (lihat tabel G).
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
  bagian.push(`### F. Nilai Aktivitas\n\n${blok(b.nilaiCsv)}`);
  bagian.push(`### G. Aktivitas konten HTML bebas\n\n${blok(b.htmlCsv)}`);
  bagian.push(mentahMuat
    ? `### H. Data mentah (semua kejadian)\n\n${blok(b.mentahCsv)}`
    : b.mentahCsv
      ? `### H. Data mentah (semua kejadian)\n\n_Data mentah terlalu besar untuk dimuat di berkas ini. Unduh "CSV mentah (semua event)" dari Command Center dan unggah bersama berkas ini bila analisis memerlukannya._`
      : `### H. Data mentah (semua kejadian)\n\n_(tidak ada data)_`);

  return bagian.join('\n\n') + '\n';
}
