# Graph Report - Sistemasi Modul Interaktif  (2026-12-22)

## Corpus Check
- 106 files · ~1,062,352 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 1589 nodes · 2788 edges · 109 communities (93 shown, 16 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 186 edges (avg confidence: 0.84)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `80e68244`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Render the current NAV item into the viewport
- ambil-hover.mjs
- generate_html
- Buffer an activity tracking event
- devDependencies
- buka
- activity_store.py
- steps.ts
- CommandCenter.tsx
- BlockEditor.tsx
- App.tsx
- BlockPreview.tsx
- api.ts
- RefleksiPanel.tsx
- compilerOptions
- PanduanTabel.tsx
- Bedah: SCORM "Penyusunan Sasaran Kinerja Pegawai" (KLC2)
- SlidePreview
- compilerOptions
- ccPost
- hkpd_to_moduledata.mjs
- Knowledge Check Gate
- E. Storyboard per adegan
- cek-demo.mjs
- Canvas
- Navigate to a NAV index, enforcing all gating rules
- draft_store.py
- xlsxSederhana.ts
- DtableFields
- plugins
- r2.py
- CommandCenter
- GraphicStyleSelect.tsx
- types.ts
- Ambang "Ditinggal" — 4 Menit
- ambil-gaya.mjs
- PreviewExport
- icons.svg (SVG sprite sheet)
- uploadImageToStorage
- build_source_printout.py
- ambil-aset.mjs
- Apa Saja yang Bisa "Dilihat" oleh Modul Interaktif TEMPA
- api/index.py
- QuizBuilder
- api_activity_my_recap
- supabase_setup.sql
- vite-env.d.ts
- tsconfig.json
- Aktifkan Rekam Aktivitas Peserta (toggle)
- make_template.py
- app/index.html — Vite React Entry HTML
- supabase_activity_setup.sql
- App Favicon Icon (Purple-Blue Gradient Mark)
- Hero Illustration (Floating Rounded Square)
- React Logo (Vite Scaffold Asset)
- Vite Logo (Stock Asset)
- Pola kartu -> modal detail
- Panduan Fitur — Template Modul Ikram
- Close modal block
- SVG donut chart renderer
- Open the mobile sidebar drawer
- Learning Recap Popup ('Ringkasan Belajarmu')
- ambil-gulir.mjs
- CoverForm.tsx
- naskah.ts
- ambil-karya.mjs
- PaketExportDialog.tsx
- Khusus.tsx
- f
- BlockEditor
- Identity Resolution & NIP Capture
- post
- api_extract_pptx
- HASIL ANALISIS — judul modul (`metadata_modul_mayoritas.module_title`)
- Video Progress Tracking
- pratinjau.js
- PanduanBaca.tsx
- PROMPT — Videografis Promosi TEMPA (versi panjang)
- Dev Mode Panel
- Canvas.tsx
- dependencies
- Video.tsx
- index.py
- compilerOptions
- Layar.tsx
- PreviewExport.tsx
- buat-sfx.mjs
- Articulate 360 Block Runtime
- EmojiPicker.tsx
- Video promosi TEMPA (Remotion)
- Panduan Menyusun Modul & Kuis: Supaya Jalan Pintas Tidak Menguntungkan
- BlockAddMenu
- HASIL ANALISIS — judul modul (`metadata_modul_mayoritas.module_title`)
- esc
- checkNetwork
- generator.py
- changeBlockType
- SCORM API Wrapper
- render_block
- jadwal.ts
- render_articulate
- htmlb_semua
- Alat "Cek Rekam Aktivitas"

## God Nodes (most connected - your core abstractions)
1. `App()` - 34 edges
2. `CommandCenter()` - 31 edges
3. `f()` - 30 edges
4. `react` - 27 edges
5. `ModuleData` - 23 edges
6. `kemajuan()` - 23 edges
7. `esc()` - 22 edges
8. `generate_html()` - 21 edges
9. `PreviewExport()` - 20 edges
10. `Navigate to a NAV index, enforcing all gating rules` - 20 edges

## Surprising Connections (you probably didn't know these)
- `14 Jenis Blok Konten` --references--> `render_block()`  [INFERRED]
  Panduan-Fitur-Template-Modul-Ikram.html → server/api/generator.py
- `Preview & Export (Tahap 5)` --references--> `generate_html()`  [INFERRED]
  Panduan-Fitur-Template-Modul-Ikram.html → server/api/generator.py
- `Import PPTX (Tahap 1)` --references--> `extract()`  [INFERRED]
  Panduan-Fitur-Template-Modul-Ikram.html → server/api/pptx_extract.py
- `Token warna blok colorClasses(name)` --semantically_similar_to--> `Token warna ditukar utuh per konsep`  [INFERRED] [semantically similar]
  docs/bedah-scorm-klc2-skp.md → app/src/paket/paket-shell.html
- `Verifikasi frontend lewat string di bundle` --semantically_similar_to--> `Cara memverifikasi ulang temuan bedah`  [INFERRED] [semantically similar]
  CLAUDE.md → docs/bedah-scorm-klc2-skp.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Activity buffer -> outbox -> Supabase send pipeline** — server_api_shell_template_actevent, server_api_shell_template_actflush, server_api_shell_template_actsend [EXTRACTED 1.00]
- **goTo() navigation gate checks** — server_api_shell_template_goto, server_api_shell_template_kcallansweredforslide, server_api_shell_template_artpendingonslide [EXTRACTED 1.00]
- **Alur membuka modul: render daftar -> buka() -> tab mewarisi origin -> ISI ditulis** — app_src_paket_paket_shell_renderpanel, app_src_paket_paket_shell_renderindeks, app_src_paket_paket_shell_buildorbit, app_src_paket_paket_shell_buka, app_src_paket_paket_shell_isi, app_src_paket_paket_shell_document_write_bukan_blob [EXTRACTED 1.00]
- **Lima pola prioritas tinggi hasil bedah KLC2 yang diusulkan masuk builder** — docs_bedah_scorm_klc2_skp_fluid_clamp_sizing, docs_bedah_scorm_klc2_skp_searchtext_per_slide, docs_bedah_scorm_klc2_skp_resume_localstorage_stempel_build, docs_bedah_scorm_klc2_skp_preloader_import_meta_glob, docs_bedah_scorm_klc2_skp_token_warna_blok [EXTRACTED 1.00]
- **Tiga konsep tata letak dashboard (Panel, Indeks, Orbit) dipilih satu lewat KONSEP** — mockups_landing_konsol_modul_panel_concept, mockups_landing_konsol_modul_indeks_concept, mockups_landing_konsol_modul_orbit_concept, app_src_paket_paket_shell_konsep, app_src_paket_paket_shell_token_warna_per_konsep [EXTRACTED 1.00]
- **Filled black brand-logo icon group (Bluesky, Discord, GitHub, X)** — app_public_icons_bluesky_icon, app_public_icons_discord_icon, app_public_icons_github_icon, app_public_icons_x_icon [INFERRED 0.85]
- **Articulate SCORM-in-SCORM containment** — server_api_shell_template_artmakeshim, server_api_shell_template_scormfindapi, server_api_shell_template_concept_articulate_runtime [INFERRED 0.85]
- **Research Basis for Idle/Reading-speed Thresholds** — panduan_fitur_template_modul_ikram_ambang_ditinggal_4_menit, panduan_fitur_template_modul_ikram_ambang_dibaca_238wpm, server_api_shell_template_actidlethresholdms, server_api_generator [INFERRED 0.85]

## Communities (109 total, 16 thin omitted)

### Community 0 - "Render the current NAV item into the viewport"
Cohesion: 0.18
Nodes (21): Get or create the shared Web Audio context, Schedule a single oscillator tone, Record a quiz option selection, Inject/play per-slide voiceover audio, Section Quiz Checkpoint, Check whether a section's quiz has been passed, Play the correct-answer chime, Play the quiz-failed tone (+13 more)

### Community 1 - "ambil-hover.mjs"
Cohesion: 0.16
Nodes (12): DIR, ev(), foto(), H, JENIS, kirim(), l, pg (+4 more)

### Community 2 - "generate_html"
Cohesion: 0.11
Nodes (19): Preview & Export (Tahap 5), build_nav(), clamp_brightness(), count_articulate(), count_interaktif(), generate_html(), hex_to_rgba(), js_str() (+11 more)

### Community 3 - "Buffer an activity tracking event"
Cohesion: 0.13
Nodes (28): Accordion block renderer, Bind global activity listeners for idle detection, Boot activity tracking: resume outbox, resolve identity, start/gate, Check elapsed time against idle threshold, pause segment, Close out timing for the previous slide and emit slide_view, End the activity session and flush final events, Buffer an activity tracking event, Flush buffered + outboxed activity events to the server (+20 more)

### Community 4 - "devDependencies"
Cohesion: 0.05
Nodes (39): dependencies, @dnd-kit/core, @dnd-kit/sortable, @dnd-kit/utilities, react, react-dom, @zip.js/zip.js, devDependencies (+31 more)

### Community 5 - "buka"
Cohesion: 0.05
Nodes (44): buildOrbit(), buka(), Cangkang Paket Modul (paket-shell), cocok() - penyaring pencarian modul, document.write ke tab baru, bukan blob: URL, fokusOrbit(), ISI (HTML utuh tiap modul), Konstanta KONSEP (dipatok saat export) (+36 more)

### Community 6 - "activity_store.py"
Cohesion: 0.05
Nodes (71): batalkan_tanda(), _bobot_efektif(), cocreation_notes_for_learner(), cocreation_tree(), _detik(), _detik_dilompati(), fetch_rows(), _gabung_catatan() (+63 more)

### Community 7 - "steps.ts"
Cohesion: 0.08
Nodes (28): EntriBlok, REFLEKSI_RIKO, TUR_BLOK, VIDEO_CONTOH, bersihkanChrome(), BuilderDemo, cariDiFrame(), DEMO_ABORT (+20 more)

### Community 8 - "CommandCenter.tsx"
Cohesion: 0.13
Nodes (18): ActivityLearner, ActivityModule, ActivitySession, CocreationModule, CocreationNote, CatatanSlidePeserta, CocreationPesertaView(), jarakWaktu() (+10 more)

### Community 9 - "BlockEditor.tsx"
Cohesion: 0.07
Nodes (24): uploadMediaToStorage(), BlockFields(), FieldStyle, HTMLB_NAMA, HTMLB_PERAN, IZIN_SARANG, KnowledgeFields(), lanjutkanDaftar() (+16 more)

### Community 10 - "App.tsx"
Cohesion: 0.10
Nodes (19): draftExists(), App(), handleCreateProject(), handleImportJson(), hentikanDemo(), mulaiDemo(), onKey(), AutosaveIndicator() (+11 more)

### Community 11 - "BlockPreview.tsx"
Cohesion: 0.14
Nodes (13): BLOCK_LABELS, BLOCK_TYPES, Props, AccordionDemo(), BLOCK_PREVIEW_STYLES, BlockPreviewCard(), FlowDemo(), LOREM (+5 more)

### Community 12 - "api.ts"
Cohesion: 0.11
Nodes (25): ArticulateInfo, CocreationSection, CocreationSlide, deleteArticulate(), extractPptx(), NilaiAktivitasRow, panduanPost(), panduanSave() (+17 more)

### Community 13 - "RefleksiPanel.tsx"
Cohesion: 0.18
Nodes (16): RefleksiJawaban, RefleksiKiriman, jawabanTeks(), Kolom, kolomPoin(), RefleksiPanel(), unduh(), SEL (+8 more)

### Community 14 - "compilerOptions"
Cohesion: 0.08
Nodes (23): compilerOptions, allowArbitraryExtensions, allowImportingTsExtensions, erasableSyntaxOnly, jsx, lib, module, moduleDetection (+15 more)

### Community 15 - "PanduanTabel.tsx"
Cohesion: 0.09
Nodes (25): PeringatanDetail, PolaTidakLazim, VideoDetail, BadgePola(), NamaPeserta(), PeringatanRincian(), perluTindakLanjut(), RingkasanBar() (+17 more)

### Community 16 - "Bedah: SCORM "Penyusunan Sasaran Kinerja Pegawai" (KLC2)"
Cohesion: 0.09
Nodes (21): 10. Cara memverifikasi ulang temuan ini, 1. Ringkas teknologi, 2.1 Mesin layar (state machine di root), 2.2 Resume otomatis via localStorage ber-stempel build, 2.3 Struktur konten: slide = komponen React, bukan data, 2.4 Preloader yang mengukur progres nyata, 2. Arsitektur aplikasi, 3. Layar-layar (+13 more)

### Community 17 - "SlidePreview"
Cohesion: 0.53
Nodes (5): SlidePreview(), bawaPopupKeLayar(), gulirKeBlokAktif(), jumpToSlide(), sorotBlokAktif()

### Community 18 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, lib, module, moduleDetection, noEmit, noFallthroughCasesInSwitch (+11 more)

### Community 19 - "ccPost"
Cohesion: 0.19
Nodes (14): ccBatalkanTanda(), ccDitandai(), ccListLearners(), ccListModules(), ccListSessions(), ccPost(), ccRefleksi(), ccTandaiUji() (+6 more)

### Community 20 - "hkpd_to_moduledata.mjs"
Cohesion: 0.16
Nodes (17): blockTypes, CALLOUT_VARIANT, decodeEntities(), htmlField(), [inFile, outFile], mapBlock(), mapKnowledgeCheck(), moduleData (+9 more)

### Community 21 - "Knowledge Check Gate"
Cohesion: 0.45
Nodes (11): Knowledge Check Gate, Check whether all Knowledge Check items on a slide are answered, Record a Knowledge Check answer, handle retry-until-correct, Apply the final locked result state for a KC question, Find a Knowledge Check question by block/index, Mark one KC option button as tried-and-wrong, Open the Knowledge Check popup for a slide, Restore prior wrong KC attempts on popup reopen (+3 more)

### Community 22 - "E. Storyboard per adegan"
Cohesion: 0.07
Nodes (28): A. Masalah yang diangkat di pembuka (Langkah 1), Adegan 10 — Fitur pendukung (3:25,4 – 3:30,6) · label `TEMPA`, Adegan 11 — Aman & siap dipakai (3:30,8 – 3:36,2), Adegan 12 — Penutup (3:36,4 – 3:48,2), Adegan 1 — Masalahnya (0:00 – 0:20,4), Adegan 2 — Perkenalan TEMPA (0:20,4 – 0:33,8) · label `TEMPA · Beranda`, Adegan 3 — Import PPTX (0:34,0 – 0:39,6) · label `1 · Import PPTX`, Adegan 4 — Susun Modul (0:39,8 – 0:50,4) · label `2 · Susun Modul` (+20 more)

### Community 23 - "cek-demo.mjs"
Cohesion: 0.27
Nodes (15): AKAR, ambangIdleSamaDiDuaMesin(), baca(), captionTidakDitulisDuaKali(), F, gagal(), kaitDataDemoTerpasang(), kaitTemaTerpasang() (+7 more)

### Community 24 - "Canvas"
Cohesion: 0.19
Nodes (17): Canvas(), addBlankSlide(), addBundle(), addSection(), bukaSlideNomor(), bundlesFor(), gulirKeBaris(), onDragEnd() (+9 more)

### Community 25 - "Navigate to a NAV index, enforcing all gating rules"
Cohesion: 0.14
Nodes (24): Peringatan Kecepatan Baca, Group a section's NAV items into singles/bundles/quiz, Handle 'go back and reread' from reading warning, Handle 'proceed anyway' from reading warning, Close the mobile sidebar drawer, Reading-Speed & Idle Detection, Sidebar & Slide Navigation, Navigate to the next NAV item (+16 more)

### Community 26 - "draft_store.py"
Cohesion: 0.19
Nodes (18): delete_draft(), _headers(), is_internal(), _judul_berkas(), list_drafts(), list_drafts_with_title(), load_draft(), ping() (+10 more)

### Community 27 - "xlsxSederhana.ts"
Cohesion: 0.60
Nodes (4): buatXlsx(), esc(), namaKolom(), Sel

### Community 29 - "plugins"
Cohesion: 0.22
Nodes (8): plugins, rules, react/only-export-components, react/rules-of-hooks, $schema, oxc, typescript, warn

### Community 30 - "r2.py"
Cohesion: 0.20
Nodes (13): _creds(), is_configured(), media_is_configured(), media_public_url(), presign(), _quote(), Cloudflare R2 — penanda tangan URL (presigned URL) buat paket Articulate.…, Apakah kredensial R2 lengkap terpasang di environment backend? Dipakai frontend… (+5 more)

### Community 31 - "CommandCenter"
Cohesion: 0.15
Nodes (23): ccCocreation(), ccNilai(), ccRawRows(), ccRincian(), barisCatatan(), CommandCenter(), ambilNilai(), ambilRincian() (+15 more)

### Community 32 - "GraphicStyleSelect.tsx"
Cohesion: 0.15
Nodes (10): GraphicStyleSelect(), hexToRgba(), KIND_LABEL, KINDS, PANEL_STYLE, Props, GRAPHIC_STYLE_PREVIEWS, GraphicStylePreviewSet (+2 more)

### Community 33 - "types.ts"
Cohesion: 0.20
Nodes (15): kebijakanKuisSection(), kebijakanMentah(), modeKuisSection(), BlockColor, DEFAULT_QUIZ_POLICY, KcQuestion, KEBIJAKAN_GERBANG, POPUP_BLOCK_TYPES (+7 more)

### Community 34 - "Ambang "Ditinggal" — 4 Menit"
Cohesion: 0.22
Nodes (9): Ambang "Dibaca" — 238 kata/menit, gagal di bawah 50%, Ambang "Ditinggal" — 4 Menit, Brysbaert (2019) — Reading Research Quarterly Meta-analysis (238 wpm), Chartbeat — User Engagement Tracking Methodology, Dasar Riset (Tahap 8), Flowace (2026) — Keystroke & Mouse Activity Tracking, Google Research (2013) — Eye-mouse Behavior, Huang, White & Buscher — Gaze/Cursor Study (CHI 2012) (+1 more)

### Community 35 - "ambil-gaya.mjs"
Cohesion: 0.15
Nodes (13): DIR, ev(), foto(), H, JENIS, kirim(), l, opsi (+5 more)

### Community 36 - "PreviewExport"
Cohesion: 0.21
Nodes (15): generateHtml(), PreviewExport(), catatJudulExport(), doCopy(), doDelete(), doExport(), doExportScorm(), doPreview() (+7 more)

### Community 37 - "icons.svg (SVG sprite sheet)"
Cohesion: 0.62
Nodes (7): bluesky-icon symbol, discord-icon symbol, documentation-icon symbol, github-icon symbol, social-icon symbol (generic profile/star icon), icons.svg (SVG sprite sheet), x-icon symbol (X/Twitter logo)

### Community 38 - "uploadImageToStorage"
Cohesion: 0.50
Nodes (5): uploadImageToStorage(), detectPngTransparency(), ImageUploadField(), BackgroundImageField(), handleUpload()

### Community 39 - "build_source_printout.py"
Cohesion: 0.38
Nodes (6): ambil_desain(), id_berkas(), main(), Bangun ulang Template-Modul-Ikram-Source-Code.html dari isi repo saat ini.…, Id jangkar yang stabil - dipakai href sidebar dan id <section>., Kembalikan (kepala, ekor): semuanya sebelum <div class="wrap"> dan blok…

### Community 40 - "ambil-aset.mjs"
Cohesion: 0.16
Nodes (13): DIR, ev(), foto(), H, HANYA, kirim(), l, pg (+5 more)

### Community 41 - "Apa Saja yang Bisa "Dilihat" oleh Modul Interaktif TEMPA"
Cohesion: 0.13
Nodes (14): 10. Lain-lain, 1. Siapa yang belajar, 2. Kapan dan berapa lama, 3. Apa yang dibaca dan seberapa sungguh-sungguh, 4. Video, 5. Konten Articulate (Storyline/Rise) yang dibungkus di dalam modul, 5b. Konten HTML bebas buatan penyusun (sejak 22 Desember 2026), 6. Kuis dan latihan (+6 more)

### Community 42 - "api/index.py"
Cohesion: 0.33
Nodes (5): includeFiles, maxDuration, crons, functions, api/index.py

### Community 43 - "QuizBuilder"
Cohesion: 0.36
Nodes (7): QuizBuilder(), addQuestion(), autoDistribute(), move(), removeQuestion(), setQuestions(), updateQuestion()

### Community 44 - "api_activity_my_recap"
Cohesion: 0.20
Nodes (6): api_activity_my_recap(), api_r2_delete_url(), api_r2_media_upload_url(), URL sementara buat browser meng-upload satu gambar/video/audio ke bucket media…, URL sementara buat menghapus paket yang bloknya dibuang/diganti. Tanpa ini,…, Rekap belajar SATU peserta, dipanggil dari dalam modul yang lagi dia buka.…

### Community 45 - "supabase_setup.sql"
Cohesion: 0.40
Nodes (3): public.modul_drafts_touch, modul_drafts_touch_trigger, public.modul_drafts

### Community 48 - "Aktifkan Rekam Aktivitas Peserta (toggle)"
Cohesion: 0.67
Nodes (3): Cek Kesiapan Sistem Rekam, Aktifkan Rekam Aktivitas Peserta (toggle), Sampul (Tahap 3)

### Community 66 - "Learning Recap Popup ('Ringkasan Belajarmu')"
Cohesion: 0.25
Nodes (14): SVG bar chart renderer, Learning Recap Popup ('Ringkasan Belajarmu'), Render the recap bar chart of engagement signals, Close the learner recap popup, HTML-escape a value for the recap popup, Join a list of strings with Indonesian 'dan' conjunction, Build the per-signal narration text builders for recap, Open the learner recap popup, fetching data if needed (+6 more)

### Community 67 - "ambil-gulir.mjs"
Cohesion: 0.22
Nodes (11): DIR, ev(), foto(), gulir(), halus(), kirim(), l, pg (+3 more)

### Community 68 - "CoverForm.tsx"
Cohesion: 0.11
Nodes (24): checkTrackingConfig(), payloadFor(), History, Props, CoverForm(), Props, DemoCaptionEditor(), Props (+16 more)

### Community 69 - "naskah.ts"
Cohesion: 0.11
Nodes (14): ref(), DASHBOARD, GAYA, KARTU4, KISI, NASKAH, Peristiwa, Rujukan (+6 more)

### Community 70 - "ambil-karya.mjs"
Cohesion: 0.17
Nodes (14): buka(), DIR, ev(), foto(), HANYA, K, kirim(), l (+6 more)

### Community 71 - "PaketExportDialog.tsx"
Cohesion: 0.06
Nodes (53): DraftRingkas, fetchArticulateZip(), generateHtmlForZip(), listDraftsRingkas(), AKSI_NAV, ArtKlik, bacaData(), bukaStringJs() (+45 more)

### Community 72 - "Khusus.tsx"
Cohesion: 0.13
Nodes (21): HURUF, JUDUL, LAYAR, MONO, TANGAN, W, Bunyi(), CIP (+13 more)

### Community 73 - "f"
Cohesion: 0.23
Nodes (19): campur(), f(), kemajuan(), tw(), Pembuka(), Penutup(), terbang(), UBIN (+11 more)

### Community 74 - "BlockEditor"
Cohesion: 0.12
Nodes (16): demoBoothJalan(), ambilDaftar(), BlockEditor(), add(), remove(), toggleCollapse(), blockSummary(), GridCellPreview() (+8 more)

### Community 75 - "Identity Resolution & NIP Capture"
Cohesion: 0.17
Nodes (18): Identitas Peserta Lintas Modul, Keandalan Pencatatan Data (Outbox Offline), Sisi Peserta — Yang Dialami Peserta (Tahap 6), Return from identity confirmation to the entry form, Identity Resolution & NIP Capture, Confirm and commit pending identity, start activity session, Group NIP digits per PNS NIP structure, Live-format the NIP input field while preserving caret (+10 more)

### Community 76 - "post"
Cohesion: 0.11
Nodes (26): post, api_activity_batalkan_tanda(), api_activity_cocreation(), api_activity_ditandai(), api_activity_learners(), api_activity_modules(), api_activity_nilai(), api_activity_refleksi() (+18 more)

### Community 77 - "api_extract_pptx"
Cohesion: 0.27
Nodes (10): Import PPTX (Tahap 1), api_extract_pptx(), _storage_creds(), _storage_delete(), _storage_download(), extract(), PPTX -> draft slide JSON. Mirrors the manual extraction process already proven…, _shape_image() (+2 more)

### Community 78 - "HASIL ANALISIS — judul modul (`metadata_modul_mayoritas.module_title`)"
Cohesion: 0.11
Nodes (17): 1. Yang Dihitung, 2. Hasil, 3. Yang Bisa Kita Katakan, 4. Yang Belum Bisa Disimpulkan, 5. Pemeriksaan Keadilan dan Kekuatan, 6. Langkah Berikutnya, Alur kerja, Analisis Aktivitas Modul Interaktif — v1.4 (+9 more)

### Community 79 - "Video Progress Tracking"
Cohesion: 0.42
Nodes (10): Video Progress Tracking, Global callback: flush queued YouTube player requests, Replace a YouTube facade with a real tracked IFrame player, Instantiate a YT.Player with tracked state events, Fall back to a plain untracked YouTube iframe, Flush all in-progress video checkpoints and YT samplers, Mark a video block as started, capture its slide, Handle YouTube player state changes for tracking (+2 more)

### Community 80 - "pratinjau.js"
Cohesion: 0.25
Nodes (6): cp, exe, fs, os, path, url

### Community 81 - "PanduanBaca.tsx"
Cohesion: 0.17
Nodes (14): PanduanCC, PanduanKeputusan, PanduanKolom, panduanLoad(), BAWAAN, KARTU, KEPUTUSAN, KOLOM (+6 more)

### Community 82 - "PROMPT — Videografis Promosi TEMPA (versi panjang)"
Cohesion: 0.15
Nodes (12): 0. Peran dan tujuan, 1. Bahan rujukan yang WAJIB dibaca dulu (jangan mulai dari nol), 2. Langkah 1 — Gali MASALAH yang dipecahkan TEMPA (dari isi folder, bukan karangan), 3. Langkah 2 — Peta fitur dan Command Center, 4. Langkah 3 — Naskah, storyboard, lalu MINTA PERSETUJUAN, 5. Langkah 4 — Foto layar asli, 6. Langkah 5 — Bangun `video-promosi/panjang.html`, 7. Langkah 6 — Periksa sebelum melapor (+4 more)

### Community 83 - "Dev Mode Panel"
Cohesion: 0.33
Nodes (7): Show/hide the progress block per HIDE_PROGRESS, Hide the dev-mode password modal, Dev Mode Panel, Show the dev-mode password modal, Validate dev-mode password and enable dev mode, Toggle developer mode on/off, Dev-mode preview toggle for hidden progress

### Community 84 - "Canvas.tsx"
Cohesion: 0.14
Nodes (11): SlideRow(), EmptyState(), Icon(), IconName, PATH, Props, SlideBank(), addToCanvas() (+3 more)

### Community 85 - "dependencies"
Cohesion: 0.08
Nodes (25): remotion, @remotion/cli, @remotion/google-fonts, @remotion/media, dependencies, react, react-dom, remotion (+17 more)

### Community 87 - "Video.tsx"
Cohesion: 0.17
Nodes (13): react, DUR, E, FPS, jepit, ratakan(), Logo(), Root() (+5 more)

### Community 88 - "index.py"
Cohesion: 0.11
Nodes (23): delete, get, api_cocreation_my_notes(), api_delete_draft(), api_health(), api_keepalive(), api_list_drafts(), api_load_draft() (+15 more)

### Community 89 - "compilerOptions"
Cohesion: 0.14
Nodes (13): remotion.config.ts, compilerOptions, esModuleInterop, jsx, module, moduleResolution, noEmit, resolveJsonModule (+5 more)

### Community 90 - "Layar.tsx"
Cohesion: 0.26
Nodes (11): campurKam(), daftarFoto(), geserKam(), Kam, kameraPada(), kePanggung(), Lap, Layar() (+3 more)

### Community 92 - "PreviewExport.tsx"
Cohesion: 0.17
Nodes (18): copyDraft(), deleteDraft(), listDrafts(), loadDraft(), renameDraft(), saveDraft(), handleOpenExistingDraft(), NewProjectModal() (+10 more)

### Community 93 - "buat-sfx.mjs"
Cohesion: 0.29
Nodes (7): acak(), coret(), derau(), nada(), RESEP, selubung(), TUJUAN

### Community 94 - "Articulate 360 Block Runtime"
Cohesion: 0.32
Nodes (13): Render completion status text for active Articulate blocks, Bind Articulate blocks active on the current slide, Toggle fullscreen for an Articulate iframe block, Load an Articulate block's stored CMI data, Build a fake SCORM 1.2/2004 API shim for embedded Articulate content, Articulate shim LMSGetValue/GetValue implementation, Articulate shim LMSSetValue/SetValue implementation, Mark an Articulate block as completed (+5 more)

### Community 95 - "EmojiPicker.tsx"
Cohesion: 0.33
Nodes (3): EmojiPicker(), Props, EMOJI_CATEGORIES

### Community 96 - "Video promosi TEMPA (Remotion)"
Cohesion: 0.40
Nodes (4): Ada fitur baru? Begini memperbaruinya, Aturan gerak (`src/gerak.ts`), Lihat & ekspor, Video promosi TEMPA (Remotion)

### Community 97 - "Panduan Menyusun Modul & Kuis: Supaya Jalan Pintas Tidak Menguntungkan"
Cohesion: 0.33
Nodes (5): 1. Kuis LMS: jawabannya hanya ada di modul, 2. Aktivitas di dalam modul: pribadi dan kontekstual, 3. Yang sudah dikerjakan modul secara otomatis, Daftar periksa setiap membangun modul & kuis, Panduan Menyusun Modul & Kuis: Supaya Jalan Pintas Tidak Menguntungkan

### Community 100 - "HASIL ANALISIS — judul modul (`metadata_modul_mayoritas.module_title`)"
Cohesion: 0.11
Nodes (17): 1. Yang Dihitung, 2. Hasil, 3. Yang Bisa Kita Katakan, 4. Yang Belum Bisa Disimpulkan, 5. Pemeriksaan Keadilan dan Kekuatan, 6. Langkah Berikutnya, Alur kerja, Analisis Aktivitas Modul Interaktif — v1.4 (+9 more)

### Community 101 - "esc"
Cohesion: 0.19
Nodes (17): esc(), kc_items_for_slide(), nl2br(), Tiga cara menandai tiap item, dipilih lewat `accBadge`: - 'nomor' (bawaan, JUGA…, Every newline the author actually typed (pressing Enter in the textarea)…, Rangkaian poin refleksi: opening opsional, lalu satu panel per poin di atas…, Collect all knowledge-check blocks on a slide into the shape the shell's popup…, render_accordion() (+9 more)

### Community 102 - "checkNetwork"
Cohesion: 0.29
Nodes (6): checkNetwork(), checkScorm(), findAPI(), rows(), setVerdict(), lms-probe/README.md — Uji Koneksi LMS Guide

### Community 103 - "generator.py"
Cohesion: 0.16
Nodes (14): _blok_heading(), daftar_dari_penanda(), _htmlb_jembatan(), htmlb_mode(), Generator: turns a ModuleData JSON (built via the drag-drop app) into a single…, Judul opsional di atas sebuah blok (pakai ulang field `heading` + `icon` milik…, Knowledge-check renders NOTHING inline. It surfaces as a popup when the learner…, Ubah baris berpenanda jadi <ul>/<ol>, sisanya tetap lewat nl2br. Kenapa ada:… (+6 more)

### Community 104 - "changeBlockType"
Cohesion: 0.31
Nodes (9): changeType(), ReflectionFields(), geser(), patch(), setItems(), applyBlockText(), changeBlockType(), newBlock() (+1 more)

### Community 106 - "SCORM API Wrapper"
Cohesion: 0.32
Nodes (8): SCORM API Wrapper, Load learner progress state from SCORM or localStorage, SCORM LMSCommit/Commit wrapper, Walk window/parent chain to find SCORM API, SCORM LMSFinish/Terminate wrapper, Resolve SCORM API via window or opener, Initialize SCORM session, SCORM LMSSetValue/SetValue wrapper

### Community 107 - "render_block"
Cohesion: 0.18
Nodes (11): _norm_judul(), Ubah tiap `prop:Npx` (skala panel mockup) jadi dua deklarasi berurutan: px…, Dekorasi grafis opsional (ModuleData.graphicStyle) buat satu bagian modul.…, Bentuk pembanding judul: tanpa beda huruf besar/kecil, spasi ganda, dan tanda…, Blok-blok slide, dengan satu perapian: kalau BLOK PERTAMA berupa Kartu yang…, render_block(), render_graphic_deco(), render_grid() (+3 more)

### Community 108 - "jadwal.ts"
Cohesion: 0.25
Nodes (7): { adegan, total }, AdeganTerjadwal, AWALAN, KetukanTerjadwal, susunJadwal(), Adegan, Ketukan

### Community 109 - "render_articulate"
Cohesion: 0.25
Nodes (8): art_entry(), _caption_html(), Pull the 11-char video id out of any common YouTube URL shape (watch?v=,…, File pembuka paket Articulate, RELATIF terhadap folder tujuan…, Konten Articulate 360 (Storyline/Rise) yang dibungkus jadi bagian modul. Yang…, render_articulate(), render_media(), _youtube_id()

### Community 110 - "htmlb_semua"
Cohesion: 0.22
Nodes (7): count_words(), htmlb_inventaris(), htmlb_semua(), _InventarisHtml, Perkiraan jumlah kata dari HTML yang sudah dirender: buang semua tag, hitung…, Baca kode HTML bebas: berapa elemen yang bisa dikerjakan peserta, per jenis.…, {idBlok: {total, rincian, mode}} untuk semua blok HTML bebas (termasuk di…

### Community 113 - "Alat "Cek Rekam Aktivitas""
Cohesion: 0.67
Nodes (3): Alat "Cek Rekam Aktivitas", Command Center — Rekam Aktivitas & Analitik (Tahap 7), Deteksi Otomatis Data Janggal

## Ambiguous Edges - Review These
- `Deploy (dua project Vercel)` → `Aturan graphify untuk proyek ini`  [AMBIGUOUS]
  CLAUDE.md · relation: conceptually_related_to

## Knowledge Gaps
- **409 isolated node(s):** `$schema`, `typescript`, `oxc`, `react/rules-of-hooks`, `warn` (+404 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **16 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `Deploy (dua project Vercel)` and `Aturan graphify untuk proyek ini`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **Why does `Template Modul Ikram — Source Code (Full Repo Printout)` connect `draft_store.py` to `App.tsx`, `generator.py`?**
  _High betweenness centrality (0.126) - this node is a cross-community bridge._
- **Why does `react` connect `Video.tsx` to `GraphicStyleSelect.tsx`, `types.ts`, `CoverForm.tsx`, `PaketExportDialog.tsx`, `CommandCenter.tsx`, `BlockEditor.tsx`, `App.tsx`, `BlockPreview.tsx`, `Khusus.tsx`, `RefleksiPanel.tsx`, `PanduanTabel.tsx`, `PanduanBaca.tsx`, `Canvas.tsx`, `Layar.tsx`, `PreviewExport.tsx`, `plugins`, `EmojiPicker.tsx`?**
  _High betweenness centrality (0.093) - this node is a cross-community bridge._
- **Why does `Canvas()` connect `Canvas` to `App.tsx`, `Canvas.tsx`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Are the 4 inferred relationships involving `App()` (e.g. with `onKey()` and `demoDariUrl()`) actually correct?**
  _`App()` has 4 INFERRED edges - model-reasoned connections that need verification._
- **What connects `$schema`, `typescript`, `oxc` to the rest of the system?**
  _409 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `generate_html` be split into smaller, more focused modules?**
  _Cohesion score 0.10526315789473684 - nodes in this community are weakly interconnected._