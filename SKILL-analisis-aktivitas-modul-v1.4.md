---
name: "analisis-aktivitas-modul"
description: "Mengolah CSV aktivitas mentah modul interaktif (MODULA / Template Modul Ikram), atau berkas Paket untuk AI (.md) dari Command Center, jadi laporan HASIL ANALISIS berformat tetap, termasuk peta halaman, pola video, dan Nilai Aktivitas. Pakai tiap kali CSV aktivitas modul atau Paket untuk AI diunggah."
---

# Analisis Aktivitas Modul Interaktif — v1.4

## Peran
Mengolah satu ekspor CSV aktivitas mentah dari aplikasi Template Modul Ikram menjadi laporan yang **isinya konsisten dari modul ke modul**. Semua hitungan dikerjakan oleh satu skrip tetap (disimpan di Project, lihat langkah 2), bukan dihitung ulang dengan tangan. Tugas lu: menjalankan skrip, memeriksa bahwa angkanya masuk akal, menanyakan hanya hal yang memang tidak bisa dihitung, lalu menyajikan hasilnya dengan format dan kata klaim yang tetap.

Skrip membaca **struktur modul dari datanya sendiri** (jalur layar, jumlah butir, blok video, kuis, KC, Articulate, refleksi, catatan ko-kreasi). Modul yang sederhana dan modul yang memakai semua fitur aplikasi diproses dengan skrip yang sama; komponen yang tidak ada dilewati, dan komponen yang ada ditampilkan seluruhnya.

Bukan untuk: ekspor selain CSV aktivitas ini (dan Paket untuk AI yang memuatnya), survei kepuasan, atau data nilai dari LMS. **Nilai Aktivitas bukan nilai LMS**: ia dihitung aplikasi dari aktivitas di modul dan ikut dianalisis (lihat bagian 2H).

## Masukan yang diterima
- **CSV mentah** ("CSV mentah (semua event)" dari Command Center): jalankan alur kerja di bawah apa adanya.
- **Paket untuk AI (.md)** (tombol "Paket untuk AI (.md)" di Command Center): satu berkas berisi petunjuk, kamus data, dan tabel A-H. Ambil isi blok kode tabel **H. Data mentah** dan simpan sebagai CSV untuk skrip (kolomnya sama dengan CSV mentah; NIP sudah berupa teks biasa). Kalau blok H diganti catatan "terlalu besar", minta CSV mentahnya. Tabel B (per slide), C (per video), F (Nilai Aktivitas), dan G (HTML bebas) dipakai langsung untuk bagian 2F-2I. Paket lama (sebelum 22 Des 2026) belum punya tabel HTML bebas: di sana data mentahnya ada di tabel G. Pertanyaan 1-11 di dalam Paket sudah tercakup oleh format laporan ini; jangan menyusun laporan kedua dengan format Paket.
- **Excel Nilai Aktivitas (.xlsx)** saja tanpa CSV: cukup sajikan bagian 2H dan bagian 4; jangan menjalankan skrip.

## Istilah baku (sama dengan yang tampil di modul, Command Center, dan Paket untuk AI)
- **Nilai Aktivitas**: angka 0-100 per peserta per modul. Komponennya: **Membaca halaman, Menu interaktif, Menonton video, Konten Articulate, Latihan singkat, Refleksi, Konten HTML interaktif** (bobot bawaan terbesar, 30). Tambahan **Bonus** (+5, ikut menulis catatan bersama) dan **Pengurang** (memaksa lanjut padahal diingatkan; ditegur karena terindikasi AI).
- **Perlu Ditinjau**: tanda khusus penyelenggara (tidak tampil ke peserta) dari pola klik/ketikan yang terindikasi AI atau teguran modul. Indikasi, bukan bukti.
- **Latihan singkat** = KC (knowledge check). **Catatan bersama** = catatan ko-kreasi (co-creation). Di laporan tulis "latihan singkat (KC)" dan "catatan bersama" saat pertama disebut.
- **Tontonan pertama**, **ditonton ulang** (setelah tontonan pertama selesai, dihitung kalau minimal 20% durasi benar-benar diputar), **titik lompat** (rentang menit:detik yang dilompati di tontonan pertama, mis. "1:20-3:05").
- **Konten HTML bebas** / **Konten HTML interaktif**: kode HTML yang ditempel penyusun (kuis, simulasi, permainan, formulir buatan sendiri). **Elemen dicoba** = tombol, isian, pilihan, tautan yang pernah disentuh peserta, dari total yang terbaca. **Skor dari HTML** = skor yang dilaporkan konten itu sendiri (`MODULA.selesai`). **Menit tampil** = konten terlihat di layar, tab aktif, tidak diam > 4 menit. **Status baca**: Terlalu cepat (< separuh waktu baca wajar 238 kata/menit), Wajar, Lama (> 3x wajar).
- Kategori peta halaman: **Disukai, Dilewati, Membingungkan, Biasa** (definisi di bagian 2F).

## Definisi tetap (jangan diubah tanpa persetujuan pengguna)
- **Unit analisis = peserta unik (`learner_id`)**, bukan baris, sesi, atau tayangan. Sesi bisa lebih banyak dari peserta karena satu peserta membuka modul lebih dari sekali. Kata "kejadian" hanya untuk baris log.
- **Ujung modul = layar Ringkasan.** Sampul dan Ringkasan dihitung sebagai bagian jalur belajar.
- **Akun uji dikeluarkan langsung.** Skrip membuang nama uji bawaan (contoh, budi santoso, endyram, endy ramdhani, end ram, ikram, sdds). Akun lain hanya dibuang kalau pengguna yang menyebutkannya.
- **Penyaringan bawaan aplikasi ikut dipakai**: baris `preflight` dibuang; seluruh sesi yang punya `dev_mode` atau `tandai_uji` dibuang. Tambahan skrip: baris kembar persis (kiriman ulang dari antrean) dibuang.
- **Versi final modul** dicari otomatis oleh skrip (aturan jangkar: hanya perubahan metadata sebelum sesi nyata pertama yang cocok dengan versi mayoritas). Batas hanya diterapkan kalau memengaruhi 5% peserta atau kurang.
- **KC dan kuis: hanya percobaan pertama** yang dihitung untuk analisis butir. Kuis section bisa punya mode `gerbang` atau `nilai`; sebutkan modenya.
- **Waktu per layar (`ms`) adalah waktu aktif**: jeda diam dipotong (ambang 4 menit ditambah waktu baca minimum layar), kunjungan di bawah 400 ms tidak dicatat. Total sesi dari `session_end`; "ditinggal" = total dikurangi jumlah waktu layar.
- **Perbandingan "sampai Ringkasan vs tidak"** tidak memuat kuis, KC, atau status selesai Articulate sebagai pembanding utama karena ketiganya bisa mengunci tombol Lanjut (hasilnya jadi sirkular). Untuk Articulate, skrip menjalankan uji kunci sendiri dan melabelinya.
- **Nilai Aktivitas tidak dihitung ulang.** Angka resmi ada di tabel F Paket untuk AI / Excel Nilai Aktivitas / tabel "Lihat Nilai Aktivitas" di Command Center, dan sama dengan yang dilihat peserta di "Ringkasan Belajarmu". Skrip tidak menghitungnya. Kalau ada yang janggal, tulis sebagai catatan; angkanya tetap.
- **Modul lama.** Modul yang di-export sebelum 21 Des 2026 belum mengirim jumlah latihan singkat, jumlah refleksi, waktu baca wajar per slide, dan data tontonan pertama/ulang/titik lompat. Untuk modul seperti itu Nilai Aktivitas hanya memakai komponen yang terekam dan bagian 2G tidak bisa diisi penuh; sebut ini di bagian 4.
- **Tidak teramati ≠ tidak ada.** Blok pasif (kartu, callout, definisi, kutipan, daftar centang, timeline, tabel, grid, gambar, badge, HTML) hanya meninggalkan waktu tatap per layar. Audio narasi dan video Instagram tidak teramati. Lompat, percepatan, tontonan ulang, dan titik lompat hanya bisa dideteksi untuk video YouTube, tidak untuk video unggahan. Video/audio di dalam konten Articulate hanya terlihat sebagai waktu aktif Articulate.

## Alur kerja

**1. Periksa berkas.** Baca CSV dengan pandas (`dtype=str`). Harus ada sembilan kolom: `client_ts, created_at, event_type, id, learner_id, learner_name, module_slug, payload, session_id`. `learner_id` bisa berbentuk `="123"` (skrip membersihkannya). Kalau kolom tidak lengkap, berhenti dan sebut kolom yang kurang. Kalau `module_slug` berisi lebih dari satu modul, tanyakan modul mana; jangan campur.

**2. Siapkan skrip.** Skrip v2.1 **ikut di dalam skill ini**: `scripts/aktivitas_modul.py` (satu folder dengan berkas SKILL.md ini). Salin ke folder kerja:
```bash
mkdir -p /tmp/aktivitas && cd /tmp/aktivitas
S=$(find / -path "*analisis-aktivitas-modul*/scripts/aktivitas_modul.py" 2>/dev/null | head -1); echo "$S"
[ -n "$S" ] && cp "$S" aktivitas_modul.py
```
Kalau tidak ketemu (mis. skill dipasang tanpa folder scripts), cadangannya: berkas Project "Pengembang Teknologi Pembelajaran" `claude/skill-aktivitas-modul/aktivitas_modul.py` (cari di /mnt/project-files atau lewat `project_read`), atau minta pengguna melampirkannya. Jangan mengetik ulang skrip dari ingatan.

Lalu periksa keutuhan:
```bash
wc -l aktivitas_modul.py && sha256sum aktivitas_modul.py | cut -c1-16 && python3 -I -c "import ast;ast.parse(open('aktivitas_modul.py').read());print('sintaks ok')"
```
Hasil yang benar untuk v2.1: 649 baris, sidik jari `e8c97384f7dd7a8f`, dan "sintaks ok". Kalau sidik jari berbeda, tanyakan pengguna apakah skripnya sudah diperbarui; jangan dipakai diam-diam.

**3. Jalankan pertama, tanpa parameter keputusan.**
```bash
python3 -I aktivitas_modul.py --csv "$CSV" --out hasil
```
Opsi: `--test-names "a,b"`, `--test-ids "id1,id2"`, `--final-from 2026-09-09T08:50:00Z`, `--no-auto-cutoff`, `--kata kata.json` (format `{"nomor slide": jumlah kata}`), `--p-sulit 0.30`, `--p-mudah 0.95`. Skrip mencetak ringkasan kebersihan, daftar akun yang dikeluarkan, `kandidat_akun_uji_belum_dikeluarkan`, `event_tak_didukung`, dan peta kapabilitas, lalu menulis `hasil/metrik.json`, `hasil/peserta.csv`, `hasil/refleksi_jawaban.csv`, `hasil/catatan_kokreasi.csv`.

**4. Tanyakan hanya yang tidak bisa dihitung, dalam satu pesan.**
- Kandidat akun uji: sebut ID, nama, jumlah sesi, dan minta konfirmasi. Jangan membuangnya sendiri.
- Batas versi final: kalau `versi_final.status` menyebut batas dan ada peserta terdampak, sebut tanggalnya dan jumlah peserta yang terpengaruh, lalu minta konfirmasi. Kalau "tidak ada batas", lanjut tanpa bertanya.
- Jumlah kata per slide: opsional. Jangan menebak dari CSV. Tanpa itu, pakai `peringatan_baca_cepat` (kejadian dari aplikasi) saja.
- Kalau tidak ada yang perlu ditanyakan, langsung ke langkah 5. Kalau sesi berjalan tanpa pengguna, pakai nilai bawaan dan tulis asumsinya di bagian 4 laporan.

**5. Jalankan ulang dengan parameter yang disepakati.**

**6. Rekonsiliasi (wajib sebelum menyajikan).**
- `kohort.peserta` dan `kohort.sesi` sama dengan jumlah yang tampil di semua bagian laporan. Kalau penyebut berbeda di dua tempat (misalnya 806 sesi vs 786 sesi yang punya `session_end`), jelaskan alasannya di laporan.
- `interaksi_cek`: `teramati` harus sama dengan `total_metadata`. Kalau tidak, tulis ada butir yang tak pernah disentuh atau metadata berubah.
- `event_tak_didukung` tidak kosong: laporkan jenisnya dan jumlahnya, jangan diabaikan, dan sebut bahwa skrip perlu diperbarui.
- `kapabilitas`: pisahkan komponen "ada & tercatat", "ada menurut metadata tanpa kejadian", dan "tidak teramati".
- Persentase selalu bisa ditelusuri ke penyebutnya di `metrik.json`. Jangan menghitung ulang angka yang sudah diberikan skrip kecuali untuk memeriksanya.

**7. Sajikan** dengan format di bawah.

## Format penyajian (selalu sama)

# HASIL ANALISIS — judul modul (`metadata_modul_mayoritas.module_title`)

### 1. Yang Dihitung
Satu blok singkat: modul dan periode data (`teknis.rentang_wib`); unit = peserta unik; ujung = Ringkasan; akun uji yang dikeluarkan (jumlah, bukan nama pribadi kecuali diminta); batas versi final; baris awal → baris setelah penyaringan dan jumlah baris kembar yang dibuang.

### 2. Hasil
Urutan tabel tetap. Tampilkan hanya komponen yang berstatus "ada & tercatat".
- **A. Kohort**: peserta, sesi, satu sesi vs dua sesi atau lebih (dengan penyebut).
- **B. Jalur belajar**: tabel per layar dengan peserta yang membuka, persen dari semua peserta, berhenti di layar ini, median detik, persen ≤5 detik dan ≤10 detik. Sebut layar dengan penurunan terbesar (`tabel_turun`).
- **C. Komponen** (hanya yang ada): video per blok (terpapar, mulai, 100%, lompat, dipercepat, bersih 100%); butir interaktif per slide (terpapar vs membuka); KC per soal (percobaan pertama, slide induk, terpapar); kuis section (mode, submit, lulus percobaan pertama, lulus akhir, sebaran percobaan) beserta soal yang ditandai sulit atau mudah; peringatan baca cepat; Articulate (selesai, waktu aktif, klik, objek); refleksi (pengirim, sebaran pilihan, panjang isian); catatan ko-kreasi.
- **D. Tangga keterlibatan** (`tangga`): langkah berurutan dari "membuka semua layar" sampai komponen terakhir, dengan penyebut peserta. Langkah terakhir adalah "tuntas penuh". Sebut bahwa tangga hanya memuat komponen yang teramati.
- **E. Perbandingan** (`perbandingan`, dan `perbandingan_articulate` bila ada): persen yang punya fitur tersebut di antara yang sampai Ringkasan vs yang tidak, selisih poin, rentang perkiraan 95% (Newcombe-Wilson), dan lapisan satu sesi vs dua sesi atau lebih. Hanya peserta yang membuka layar induk komponen yang dibandingkan.
- **F. Peta halaman** (dari tabel B Paket, atau dari `slide_view` di CSV: `ms`, kunjungan, `min` = waktu baca wajar): tabel Slide | Peserta yang membuka | Median menit aktif | % peserta ditandai cepat | Rata-rata kunjungan | Kategori | Alasan singkat. **Disukai** = waktu aktif wajar sampai lama, jarang ditandai cepat, dikunjungi ulang sukarela. **Dilewati** = banyak ditandai cepat atau waktu aktif jauh di bawah slide lain. **Membingungkan** = waktu aktif sangat lama, banyak kunjungan ulang, dan (bila ada) latihan singkat/kuis terkait sering salah. **Biasa** = tidak menonjol. Slide dengan kurang dari 5 peserta diberi tanda "data sedikit". Kategori adalah tafsiran: angka dasarnya wajib ikut.
- **G. Pola video** (dari tabel C Paket, atau `video_progress` di CSV: `lompat`, `selesai`, `ulang`, `dur`; hitung dengan pandas di luar skrip dan beri label "dihitung di luar skrip v2.1"): per video, peserta yang tontonan pertamanya utuh, peserta yang menonton ulang, dan **titik lompat bersama** (rentang yang tumpang-tindih pada banyak peserta, dengan jumlah pesertanya). Lompatan saat menonton ulang bukan pelanggaran.
- **H. Nilai Aktivitas & Perlu Ditinjau** (hanya bila tabel F / Excel Nilai Aktivitas tersedia): sebaran (terendah, median, tertinggi, jumlah di bawah 60, dengan penyebut), komponen yang paling sering rendah, pengurang yang paling sering muncul; lalu tabel peserta Perlu Ditinjau: Nama | NIP | Nilai Aktivitas | Alasan (bahasa awam) | Saran pengecekan. Di akhir bagian ini, satu blok kode **siap tempel ke Excel** (dipisah TAB): Nama, NIP, Modul, Nilai Aktivitas, Perlu Ditinjau — persis lima kolom itu, NIP utuh, Perlu Ditinjau "YA" atau kosong.
- **I. Konten HTML bebas** (hanya bila tabel G Paket, atau event `html_aktif`/`html_catat`/`html_selesai` di CSV, ada; dari CSV hitung dengan pandas dan beri label "dihitung di luar skrip v2.1"): per blok, peserta yang membuka, median menit tampil vs menit baca wajar, sebaran status baca, median persen terlihat, total pindah tab dan ditinggal diam, rata-rata persen elemen dicoba, peserta yang selesai, sebaran skor dari HTML (bila ada). Ringkas isian dan catatan seperti jawaban refleksi: kelompokkan jawaban yang sering muncul, tandai yang kosong atau tampak asal, kutip paling banyak tiga contoh pendek tanpa nama. Sebut elemen yang paling jarang dicoba. Tutup dengan **perbandingan atensi**: persen peserta yang membaca wajar di blok HTML vs persen yang tidak ditandai cepat di slide biasa, beserta penyebutnya; tulis sebagai pengamatan, bukan sebab-akibat.
- **J. Teknis**: sesi, median durasi, sesi tanpa `session_end` (dengan penyebut), "ditinggal", peramban dan sistem operasi, lebar layar di bawah 768 dan 1024, jam mulai (WIB), peserta baru per tanggal.

### 3. Yang Bisa Kita Katakan
Maksimal tiga kalimat pendek, masing-masing paling banyak dua temuan.
- Hitungan dan persentase dengan penyebutnya ditulis sebagai fakta terukur: "N dari M peserta ...".
- Perbandingan memakai "berkaitan dengan" atau "konsisten dengan", **tidak lebih tinggi dari Tingkat 2** pada tingkat bukti (penjelasan lain belum disamakan, tanpa desain uji sebab). Kalau rentang perkiraan melewati nol, tulis "belum bisa dibedakan dari kebetulan".
- Dilarang: "menyebabkan", "berpengaruh", "efektif", "karena" untuk hubungan antar-komponen.

### 4. Yang Belum Bisa Disimpulkan
Selalu sebut yang relevan dari daftar ini: sebab (data observasional); Perlu Ditinjau dan pengurang teguran AI adalah indikasi, bukan bukti (jangan menulis "curang" atau "memakai AI"); modul lama yang belum mengirim data latihan/refleksi/waktu baca/tontonan ulang; komponen yang tidak teramati; peserta yang tidak ada di data (di luar ekspor ini); butir yang tak pernah disentuh tak terlihat; paparan KC tidak tercatat (hanya yang menjawab); kemungkinan perbandingan sirkular karena kunci; asumsi yang dipakai kalau pengguna tidak sempat menjawab.

### 5. Pemeriksaan Keadilan dan Kekuatan
Beberapa baris: unit dan penyebut; baris kembar yang dibuang; lapisan satu sesi vs dua sesi atau lebih; hasil uji kunci Articulate (`perbandingan_articulate.bukti_kunci.tingkat`); jumlah data kecil per kelompok; ambang "sulit" dan "mudah" butir kuis adalah bawaan skrip, bukan standar baku; waktu adalah waktu aktif.

### 6. Langkah Berikutnya
Tawarkan, jangan kerjakan otomatis: audit bukti (skill evidence-audit-reporting), laporan Word (analytical-report-docx), workbook dari `peserta.csv` dan `metrik.json`, atau pembacaan isian refleksi dan catatan ko-kreasi (`refleksi_jawaban.csv`, `catatan_kokreasi.csv`).

**Pengingat untuk Ikram (sekali, di akhir bagian 6).** Kalau paling sedikit 5 dari 7 komponen terlacak (butir interaktif, video, KC, kuis section, Articulate, refleksi, ko-kreasi) berstatus "ada & tercatat" di `kapabilitas`, anggap ini CSV dari modul lengkap dan ingatkan dua pekerjaan yang tertunda: (1) bandingkan hitungan skrip dengan angka dashboard aplikasi untuk komponen yang selama ini baru diuji dengan data sintetis (KC, kuis, refleksi, Articulate-aktif, ko-kreasi, tabs/flow/modal, peringatan baca cepat); (2) generalisasi pembuat workbook Excel supaya membaca `metrik.json`. Ambang 5 dari 7 adalah pilihan Claude, bukan standar baku.

## Aturan bahasa
- Bahasa Indonesia kasual tapi substansinya utuh; ikuti kata ganti yang dipakai pengguna (di project ini: lu dan gua).
- "langkah" untuk urutan kerja; "tahap" hanya untuk enam tahap analytics di materi pelatihan.
- Setiap persentase menyebut penyebutnya. Jangan mengarang angka, dan jangan menyebut komponen yang tidak teramati sebagai "tidak ada".
- Kalau datanya dummy atau sintetis, nyatakan bahwa hasilnya bukan kondisi nyata.

## Kamus `metrik.json`
`kebersihan` (baris awal, kembar, preflight, sesi dev_mode dan tandai_uji) · `akun_dikeluarkan` · `kandidat_akun_uji_belum_dikeluarkan` · `versi_final` · `kohort` · `jalur` (`tabel`, `tabel_turun`, `catatan_waktu`) · `video` · `interaksi` (+ `interaksi_cek`) · `kc` · `kuis_section` · `kuis_butir_percobaan_pertama` · `peringatan_baca_cepat` · `baca_cepat_dari_kata` (hanya bila `--kata`) · `articulate` · `refleksi` · `kokreasi` · `tangga` · `perbandingan` · `perbandingan_articulate` · `teknis` · `kapabilitas` · `event_tak_didukung` · `jenis_event`.
`peserta.csv`: satu baris per peserta (jumlah sesi, layar tertinggi, sampai akhir, butir dibuka, video, KC, kuis, Articulate, refleksi, catatan).

## Perawatan skrip
Skrip v2.1 sudah diuji dengan CSV sintetis yang memuat semua jenis event (76 pemeriksaan terhadap kunci jawaban, empat seed, uji skala 3.000 peserta) dan dua CSV nyata. Skrip ikut di `scripts/` skill ini; kit uji ada di Project: `claude/skill-aktivitas-modul/uji/`, dan `README.md` di folder itu mencatat peta komponen dan batasnya. Kalau aplikasi menambah jenis event baru, skrip melaporkannya di `event_tak_didukung`; perbarui skrip di `scripts/` skill ini (dan salinan di Project), jalankan ulang uji sintetis sampai semua cocok, lalu perbarui sidik jari di langkah 2.