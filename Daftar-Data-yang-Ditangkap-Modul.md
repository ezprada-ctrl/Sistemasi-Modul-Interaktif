# Apa Saja yang Bisa "Dilihat" oleh Modul Interaktif MODULA

*Ringkasan untuk pimpinan. Disusun 21 Desember 2026.*

Setiap modul yang dibuat dengan aplikasi MODULA punya perekam aktivitas di
dalamnya. Ibaratnya, modul ini bukan sekadar buku yang dibagikan. Modul ini
seperti ruang kelas yang punya pengawas: ia tahu siapa yang masuk, berapa
lama ia benar-benar belajar, bagian mana yang dibaca sungguh-sungguh dan mana
yang dilewati, bagaimana ia menjawab soal, dan apakah yang mengerjakan
tampaknya manusia atau mesin (AI).

Semua catatan masuk ke **Command Center**, halaman pantauan bagi penyelenggara.

---

## 1. Siapa yang belajar

- **Nama dan NIP peserta**: diambil otomatis dari LMS, atau diisi peserta saat membuka modul.
- **Modul apa yang dibuka**: judulnya, jumlah halamannya, video, dan bagian interaktifnya.
- **Perangkat yang dipakai**: ukuran layar, HP atau komputer (layar sentuh atau tidak), jenis peramban, dan zona waktunya.
- **Apakah modul tersambung dengan benar ke LMS**: kalau gagal, penyebabnya ikut tercatat.

## 2. Kapan dan berapa lama

- **Kapan mulai dan kapan berhenti**, serta total lamanya membuka modul.
- **Berapa menit benar-benar aktif**. Ini dibedakan dari waktu modul dibiarkan terbuka.
  - Kalau 4 menit tidak ada gerakan sama sekali, peserta dianggap meninggalkan modul.
  - Lama membuka tab tidak sama dengan lama belajar.
- **Kapan peserta pergi**: menutup modul, pindah ke tab lain, atau HP-nya terkunci.

## 3. Apa yang dibaca dan seberapa sungguh-sungguh

- **Setiap halaman yang dibuka** dan **berapa detik halaman itu dibaca**.
- **Halaman yang dibaca terlalu cepat**: lebih cepat daripada waktu wajar untuk membaca isinya.
  - Modul memperingatkan peserta sebelum masuk kuis.
  - Pilihan peserta tercatat: kembali membaca, atau tetap lanjut ("yakin").
- **Bagian interaktif yang dibuka**: kartu lipat, tab, alur bertahap, jendela penjelasan. Tercatat yang mana saja, dan di halaman berapa.

## 4. Video

- **Berapa persen video yang ditonton.**
- **Apakah diputar dipercepat** (misalnya 2x) **atau dilompati.**
- **Tontonan pertama dibedakan dari tontonan ulang.** Yang dinilai adalah
  tontonan pertama: apakah ditonton utuh dari awal sampai akhir tanpa
  dilompati.
- **Bagian mana yang dilompati**, lengkap dengan menitnya (misalnya
  "menit 1:20 sampai 3:05"). Kalau banyak peserta melompati bagian yang sama,
  itu tanda bagian video tersebut perlu diperbaiki.
- **Berapa kali video ditonton ulang** setelah selesai. Ini dianggap tanda
  baik (videonya layak ditonton lagi), bukan pelanggaran. Tontonan ulang baru
  dihitung kalau minimal seperlima panjang video benar-benar diputar.
- Berlaku untuk video YouTube dan video yang diunggah langsung lewat blok
  Media. Untuk video unggahan, modul yang di-export sebelum pembaruan
  23 Des 2026 hanya mencatat persen tontonnya.
- **Video yang ditempel di HTML bebas ikut direkam** dengan rincian yang sama:
  kode embed YouTube dan tag `<video>`. Ukuran dan rasionya tetap mengikuti
  kode penyusun. Berlaku untuk modul yang di-export sesudah fitur ini ada.
  Embed dari situs lain (Instagram, Vimeo, Google Drive) belum bisa direkam.

## 5. Konten Articulate (Storyline/Rise) yang dibungkus di dalam modul

- **Sudah selesai atau belum.**
- **Berapa menit aktif** di dalam konten itu.
- **Objek mana saja yang diklik**: tombol, titik-sentuh, pembuka lapisan. Contohnya "12 dari 15 objek sudah dicoba".
- **Video dan audio di dalam Articulate**: selama diputar, peserta dihitung
  aktif walaupun tidak menyentuh apa pun (dulu dianggap diam).
- **Pola klik yang mencurigakan** (lihat bagian 8). Ini juga berlaku di dalam Articulate, sejak 21 Desember 2026.

## 5b. Konten HTML bebas buatan penyusun (sejak 22 Desember 2026)

Penyusun bisa menempel kode HTML sendiri ke modul: kuis buatan sendiri,
simulasi, permainan, formulir isian. Sekarang konten seperti itu ikut terekam
utuh, sama seperti konten Articulate.

- **Kodenya dibaca dulu saat modul dibuat.** MODULA menghitung berapa tombol,
  kotak isian, pilihan, dan tautan yang bisa dikerjakan peserta. Penyusun
  langsung melihat hasilnya di bawah kotak HTML, misalnya "Terbaca 5 elemen
  yang bisa dikerjakan peserta (2 tombol, 1 kotak isian, 2 pilihan)". Tombol
  yang baru muncul karena script ikut dihitung saat modul dibuka peserta.
- **Script di dalam HTML sekarang berjalan.** Dulu kuis atau permainan
  buatan sendiri yang memakai script tidak jalan di modul. Sekarang konten
  seperti itu tampil di bingkai putih tersendiri dan berfungsi normal.
- **Yang direkam per peserta:**
  - **berapa lama konten itu benar-benar terlihat di layar.** Waktu dihitung
    hanya kalau kontennya tampak di layar, tab modul sedang dibuka, dan peserta
    tidak diam lebih dari 4 menit;
  - **apakah waktu itu wajar untuk membacanya.** Jumlah kata di konten dihitung,
    lalu dibandingkan dengan kecepatan baca rata-rata (238 kata per menit, sama
    dengan halaman biasa). Hasilnya: "Terlalu cepat", "Wajar", atau "Lama";
  - **seberapa jauh kontennya digulir** (misalnya 74% bagian teratas);
  - **berapa kali ditinggal**: pindah tab saat konten ini terlihat, dan diam
    lebih dari 4 menit di depannya;
  - berapa kali mengklik, dan elemen mana saja yang dicoba ("4 dari 5 elemen");
  - **isi jawaban terakhir** di kotak isian, pilihan, dan centang
    (misalnya "Alasanmu: Karena relevan dengan tugas saya"). Kata sandi tidak
    pernah direkam, dan tiap jawaban dibatasi 200 huruf;
  - **skor dan catatan yang dilaporkan HTML-nya sendiri.** Kalau penyusun
    menambahkan satu baris `MODULA.selesai(skor, maks)` di akhir kuisnya,
    skor peserta (misalnya 2/3) ikut tercatat. `MODULA.catat('nama', isi)`
    mencatat hal lain, misalnya jawaban tiap soal.
- **Pola klik yang mencurigakan** (bagian 8) juga diperiksa di dalam konten ini.
- **HTML yang cuma berisi bacaan tetap dinilai**, dari lama dibaca dan
  seberapa jauh digulir. Dengan begitu kelihatan apakah konten HTML benar-benar
  menahan perhatian peserta dibanding halaman biasa.
- **Di Command Center**: tombol **"CSV rincian HTML bebas"** mengunduh satu
  baris per peserta per konten: lama tampil, waktu baca wajar, status baca,
  persen digulir, pindah tab, ditinggal diam, elemen dicoba dari total,
  selesai atau belum, skor, isian, dan catatan. Data yang sama ikut masuk
  "Paket untuk AI", yang juga meminta AI membandingkan perhatian peserta di
  konten HTML dengan di halaman biasa.
- **Modul lama** (dibuat sebelum 22 Desember 2026) belum merekam ini. Modulnya
  perlu di-export ulang dari MODULA dan diunggah lagi ke LMS.

## 6. Kuis dan latihan

- **Setiap jawaban**: pilihan yang diambil, benar atau salah.
- **Nilai akhir per bagian**, berikut aturan penilaian yang berlaku saat itu.
- **Berapa kali mengulang kuis.**
- **Jawaban latihan singkat** di tengah materi (cek pemahaman).

## 7. Refleksi dan catatan

- **Jawaban refleksi**: pilihan dan tulisan bebas, lengkap dengan nama dan NIP.
- **Catatan bersama (co-creation)**: ide atau masukan yang ditulis peserta di dalam modul.

## 8. Apakah yang mengerjakan manusia atau AI

Modul memperhatikan **cara** peserta berinteraksi, bukan hanya **apa** yang
dikerjakan. Manusia punya "sidik jari gerak" yang tidak rapi, sedangkan mesin
cenderung terlalu sempurna.

| Yang diamati | Manusia biasanya | Mesin/AI biasanya |
|---|---|---|
| Titik klik pada tombol | Meleset sedikit-sedikit, tidak pernah sama | Tepat di tengah tombol, berulang kali |
| Gerak kursor sebelum klik | Kursor terlihat bergerak menuju tombol | Kursor "melompat" langsung ke tombol tanpa jejak gerak |
| Lama tombol mouse ditekan | Sekitar 0,06–0,15 detik, bervariasi | Nyaris 0 detik (kilat) |
| Jarak waktu antar-klik | Tidak beraturan | Terlalu teratur, seperti metronom |
| Klik "buatan program" | Tidak ada | Ada (khas skrip otomatis kasar) |
| Mengisi kotak tulisan | Mengetik huruf demi huruf | Teks panjang muncul tanpa ada tombol ditekan |
| Menempel (paste) | Sesekali | Teks panjang ditempel |
| Tombol keyboard (Tab, Enter, panah) | Ditahan puluhan milidetik | Ditekan-lepas nyaris 0 detik |
| Peramban | Peramban biasa | Peramban yang mengaku dikendalikan alat otomatis |

Kalau tanda-tanda itu menumpuk, modul **menegur langsung** secara bertahap:

1. **Teguran pertama**: peringatan di layar. Ada pesan khusus yang ditujukan ke asisten AI agar berhenti dan mengembalikan kendali ke peserta.
2. **Teguran kedua**: peserta harus mengetik ulang kata acak. **Irama ketikannya** juga dinilai: terlalu cepat, terlalu rata, atau tanpa tombol ditekan berarti gagal.
3. **Teguran ketiga dan seterusnya**: modul dikunci **5 menit**, lalu verifikasi lagi.

Setiap teguran dan setiap respons peserta **tercatat**, beserta kode alasannya
dan halaman tempat terjadinya. Peserta yang polanya mencurigakan juga
**ditandai di Command Center**, walaupun belum sampai ditegur.

## 9. Nilai Aktivitas (0–100)

Semua catatan di atas diringkas menjadi **satu angka per peserta per modul**,
disebut **Nilai Aktivitas**. Angka ini mengukur **seberapa sungguh-sungguh
peserta belajar di modul**, bukan seberapa pintar (itu tugas kuis).

| Komponen | Bobot bawaan | Cara menilai |
|---|---|---|
| Membaca halaman | 20 | Berapa banyak halaman yang dibaca dengan waktu wajar |
| Menu interaktif | 15 | Berapa banyak kartu lipat, tab, dan jendela penjelasan yang dibuka |
| Menonton video | 25 | Seberapa utuh tontonan pertama; ditonton ulang dapat tambahan |
| Konten Articulate | 25 | Nilai penuh hanya kalau semua objek dicoba **dan** kontennya selesai |
| Latihan singkat | 10 | Berapa banyak latihan yang dijawab (bukan benar-salahnya) |
| Refleksi | 15 | Terkirim atau tidak; jawaban yang sebagian besar ditempel atau terlalu pendek dinilai lebih rendah |
| Konten HTML interaktif | **30 (terbesar)** | Separuh dari **membaca**: lama konten terlihat dibanding waktu baca wajar, dikali seberapa jauh digulir. Separuh dari **mengerjakan**: penuh kalau kuis/permainan buatan penyusun melapor selesai, kalau tidak dari berapa banyak tombol dan isian yang dicoba. HTML yang cuma bacaan dinilai dari membacanya saja |

- **Komponen yang tidak ada di modul tidak dihitung.** Misalnya modul tanpa
  video: bobot video dibagikan ke komponen lain sesuai porsinya, jadi peserta tidak rugi.
- **Bobot bisa diubah per modul** oleh penyusun di MODULA, dan penyusun bisa
  memilih apakah cara menghitungnya ditampilkan ke peserta.
- **Bonus**: +5 kalau peserta ikut menulis catatan bersama.
- **Pengurang**: −5 setiap kali memaksa lanjut padahal sudah diingatkan
  (paling banyak −15), dan −10/−20/−30 kalau ditegur karena terindikasi AI.
- **Peserta bisa melihat** nilainya sendiri di jendela "Ringkasan Belajarmu",
  lengkap dengan skor tiap komponen dan baris Bonus/Pengurang, supaya angkanya
  tidak terasa misterius.
- **Tanda "Perlu Ditinjau"** muncul kalau pola klik/ketikan terindikasi AI atau
  peserta pernah ditegur. Tanda ini **hanya dilihat penyelenggara**, tidak
  ditampilkan ke peserta.

### Cara menarik nilainya ke Excel

Di Command Center, tab **Per Peserta**, tombol **"Excel Nilai Aktivitas"**
mengunduh berkas Excel berisi lima kolom: **Nama, NIP, Modul, Nilai Aktivitas,
Perlu Ditinjau**. Nilainya tinggal dikalikan bobot yang dipakai tim (misalnya
40%) di kertas kerja nilai. Tombol **"Lihat Nilai Aktivitas"** menampilkan
tabel yang sama di layar, lengkap dengan rincian alasan tiap angka.

Unduhan lain (rincian per halaman, per video, per HTML bebas, data mentah) tetap berupa CSV,
karena bentuk itu paling mudah diolah AI. Berkas **"Paket untuk AI"** kini
juga memuat Nilai Aktivitas dan meminta AI menyusun peta halaman (disukai,
dilewati, membingungkan), pola video, daftar peserta Perlu Ditinjau, serta
tabel lima kolom yang siap ditempel ke Excel. Angka utamanya sudah dihitung
MODULA di dalam berkas itu, skrip penghitungnya ikut ditanam, dan NIP bisa
disamarkan sebelum diunduh (nama tetap tampil).

> **Penting:** modul yang dibuat sebelum pembaruan 21 Desember 2026 belum
> mengirim data latihan, refleksi, waktu baca wajar, dan tontonan ulang video.
> Nilai Aktivitas untuk modul seperti itu hanya dihitung dari data yang ada,
> jadi baru benar-benar akurat setelah modulnya di-export ulang dari MODULA dan
> diunggah lagi ke LMS.

## 10. Lain-lain

- **Mode pengembang (Dev Mode)**: kalau dinyalakan, modul mencatat bahwa ia dinyalakan, lalu berhenti merekam. Uji coba oleh penyusun tidak mencemari data.

---

## Yang TIDAK ditangkap

Supaya gambarannya jujur:

- **Tidak ada kamera, mikrofon, atau rekaman layar.** Modul tidak melihat wajah dan tidak mendengar suara.
- **Tidak membaca isi komputer atau tab lain.** Modul hanya tahu bahwa peserta pindah tab, bukan ke mana.
- **Tidak menyimpan setiap gerakan mouse.** Yang disimpan hanya ringkasan angka, misalnya "dari 20 klik, 15 tepat di tengah".
- **Deteksi AI adalah indikasi, bukan vonis.** Karena itu tegurannya bertahap, dan keputusan akhir tetap pada penyelenggara.
- **Nilai Aktivitas bukan nilai kecerdasan.** Ia mengukur kesungguhan
  mengikuti modul, bukan pemahaman. Pemahaman tetap diukur lewat kuis.
