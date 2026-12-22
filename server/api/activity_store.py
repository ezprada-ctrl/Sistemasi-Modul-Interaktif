"""
Baca data rekaman aktivitas peserta buat Command Center.

Kenapa file ini ada di BACKEND, bukan langsung dari browser:

Modul nulis ke `modul_activity` pakai anon key yang keliatan di source-nya.
Itu aman karena RLS cuma ngasih anon izin INSERT, NOL SELECT — jadi anon key
gak bisa dipakai baca data peserta lain. Konsekuensinya: yang mau BACA harus
pakai `service_role` key, dan key itu boleh hidup CUMA di sini (env var
server-side Vercel, gak pernah sampai ke browser).

JANGAN PERNAH kasih service_role key ke frontend / prefix `VITE_`: dia
nembus semua RLS dan bisa baca/hapus seluruh isi database.
"""
import json
import os
import requests

SUPABASE_URL = os.environ.get('SUPABASE_URL', '').rstrip('/')
SERVICE_KEY = os.environ.get('SUPABASE_SERVICE_ROLE_KEY', '')

READY = bool(SUPABASE_URL and SERVICE_KEY)

# Sebelumnya 1000. Rekap "Per Peserta" menarik SELURUH tabel, jadi ukuran
# halaman langsung jadi jumlah bolak-balik HTTPS: 300 ribu baris = 300
# permintaan berurutan, dan pada ~100ms per permintaan itu 30 detik - jauh di
# atas batas waktu fungsi serverless, jauh sebelum batas MAX_ROWS kesentuh.
# Waktu yang menabrak duluan, bukan memori.
#
# Aman dinaikin: loop di fetch_rows() maju sebanyak baris yang BENERAN
# diterima, bukan sebanyak yang diminta - jadi kalau setelan db-max-rows
# Supabase memangkas balasannya jadi lebih kecil, hasilnya tetap lengkap,
# cuma balik ke banyak bolak-balik seperti dulu.
PAGE_SIZE = 10000
# Katup pengaman biar satu permintaan gak narik jutaan baris ke memori
# fungsi serverless (yang jatah memorinya terbatas). Dinaikin dari 200rb:
# 500rb baris ~150MB di memori (masih di bawah jatah fungsi Vercel), dan
# ngasih ruang jauh lebih lega karena data MENUMPUK lintas pelatihan (gak ada
# retensi). Kalau tembus ini, hasilnya DIPOTONG — tapi sekarang potongannya
# KELIATAN (lihat _TRUNCATED), gak lagi diam-diam.
MAX_ROWS = 500000

# Ditandai true kalau fetch terakhir kepotong di MAX_ROWS. Dipakai biar
# Command Center bisa ngasih tau "data cuma sebagian" alih-alih diam-diam
# nampilin rekap yang kurang. Di-reset di awal tiap operasi baca top-level.
_TRUNCATED = False


# Hasil _sesi_disaring() untuk permintaan yang sedang berjalan. SENGAJA cuma
# sepanjang satu permintaan, bukan cache berumur: kalau dibiarkan hidup di
# kontainer serverless yang masih hangat, sesi yang BARU ditandai dari Command
# Center gak akan tersaring sampai kontainernya mati - persis jenis "kadang
# jalan kadang enggak" yang paling susah dilacak nanti.
_SESI_DISARING = None


def reset_truncation():
    """Dipanggil di awal TIAP permintaan baca. Namanya soal truncation, tapi
    tugasnya sekarang menandai batas permintaan - jadi cache di bawah ikut
    dibuang di sini."""
    global _TRUNCATED, _SESI_DISARING
    _TRUNCATED = False
    _SESI_DISARING = None


def was_truncated():
    return _TRUNCATED


def _headers():
    return {
        'apikey': SERVICE_KEY,
        'Authorization': f'Bearer {SERVICE_KEY}',
        'Content-Type': 'application/json',
    }


def fetch_rows(module_slug=None, columns='*', event_type=None, learner_id=None):
    """Versi daftar dari iter_rows(). Dipakai pemanggil yang butuh menahan
    semua barisnya sekaligus."""
    return list(iter_rows(module_slug=module_slug, columns=columns,
                          event_type=event_type, learner_id=learner_id))


def iter_rows(module_slug=None, columns='*', event_type=None, learner_id=None):
    """Ambil semua baris, dipaginasi.

    Loop-nya sengaja maju sebanyak baris yang BENERAN diterima dan berhenti
    pas halaman kosong — BUKAN berhenti pas `len(rows) < PAGE_SIZE`. Setelan
    `db-max-rows` Supabase bisa mangkas balasan jadi lebih kecil dari yang
    diminta; cara yang naif bikin ekspor kepotong diam-diam (pelajaran dari
    project survei-pasca-pembelajaran).

    `event_type` (opsional) nyaring di sisi server (PostgREST) — dipakai buat
    ambil cuma baris session_start yang jumlahnya = jumlah sesi (jauh lebih
    sedikit dari total baris), jadi bisa narik payload jsonb-nya tanpa nyeret
    semua event.
    """
    if not READY:
        raise RuntimeError(
            'SUPABASE_SERVICE_ROLE_KEY belum diset di project backend Vercel. '
            'Command Center butuh itu buat baca data (anon key sengaja gak punya izin baca).'
        )
    jumlah = 0
    offset = 0
    while True:
        params = {
            'select': columns,
            'order': 'created_at.asc',
            'limit': PAGE_SIZE,
            'offset': offset,
        }
        if module_slug:
            params['module_slug'] = f'eq.{module_slug}'
        if event_type:
            params['event_type'] = f'eq.{event_type}'
        # Disaring di sisi server (PostgREST): rekap pribadi peserta cuma
        # butuh barisnya sendiri, jangan seret seluruh baris modul ke memori
        # fungsi serverless cuma buat dibuang lagi di sini.
        if learner_id:
            params['learner_id'] = f'eq.{learner_id}'
        res = requests.get(
            f'{SUPABASE_URL}/rest/v1/modul_activity',
            params=params, headers=_headers(), timeout=30,
        )
        res.raise_for_status()
        rows = res.json()
        if not rows:
            break
        for r in rows:
            yield r
        jumlah += len(rows)
        offset += len(rows)
        if jumlah >= MAX_ROWS:
            global _TRUNCATED
            _TRUNCATED = True
            break


# Baris uji dari tombol "Cek Rekam Aktivitas" di Dev Mode modul. Berguna buat
# ekspor mentah (bukti modul pernah diverifikasi & kapan), tapi HARUS disaring
# dari semua rekap: itu penyusun modul yang lagi ngetes, bukan peserta belajar.
# Kalau ikut keitung, tiap modul dapat "sesi" palsu berdurasi nol.
PREFLIGHT_EVENT = 'preflight'

# Penanda "sesi ini kesentuh Dev Mode" yang dikirim modul (lihat
# devHentikanRekam() di shell-template.html). Modul berhenti merekam begitu Dev
# Mode nyala, TAPI baris yang terlanjur kekirim sebelum itu tetap ada di tabel -
# baris penanda inilah yang bikin sesinya bisa dibuang utuh di sini.
DEV_EVENT = 'dev_mode'


# Penanda MANUAL dari Command Center: "sesi ini bukan peserta, jangan dihitung".
# Dipakai buat merapikan baris uji yang terlanjur masuk sebelum penyaringan Dev
# Mode ada - mis. "contoh", "salma", NIP penyusun, NIP nol semua.
#
# SENGAJA menandai, BUKAN menghapus. Tabelnya append-only dan itu properti yang
# mahal buat dibuang: penandaan salah bisa dibatalkan (baris penandanya yang
# dihapus, bukan datanya), ekspor CSV mentah tetap lossless seperti maksud
# awalnya, dan gak ada jalan buat menghilangkan data peserta sungguhan secara
# permanen lewat satu klik yang salah.
TANDA_UJI_EVENT = 'tandai_uji'


def _sesi_disaring():
    """session_id yang tidak boleh dihitung sebagai aktivitas peserta:
    kesentuh Dev Mode, atau ditandai manual dari Command Center.

    Ditanya terpisah ke server (bukan disaring dari baris yang udah ditarik)
    karena sebagian pemanggil cuma narik SATU jenis event - mis. yang cuma
    minta 'session_start' gak akan pernah lihat baris penanda punya sesi itu,
    dan sesinya bakal lolos. Kuerinya kecil: satu kolom, dan cuma sebanyak
    sesi yang beneran ditandai.
    """
    global _SESI_DISARING
    if _SESI_DISARING is not None:
        return _SESI_DISARING
    out = set()
    for et in (DEV_EVENT, TANDA_UJI_EVENT):
        for r in fetch_rows(columns='session_id', event_type=et):
            if r.get('session_id'):
                out.add(r['session_id'])
    _SESI_DISARING = out
    return out


def _tanpa_uji(rows):
    """Buang yang bukan aktivitas peserta: baris preflight Dev Mode, dan SEMUA
    baris dari sesi yang kesentuh Dev Mode atau ditandai manual."""
    return list(_tanpa_uji_iter(rows))


def _tanpa_uji_iter(rows):
    """Versi mengalir. Dipakai pemanggil yang menarik SELURUH tabel: dengan
    versi daftar, satu permintaan menahan dua salinan penuh sekaligus (hasil
    tarikan + hasil saringan) sebelum yang pertama bisa dibuang."""
    disaring = _sesi_disaring()
    for r in rows:
        if r.get('event_type') != PREFLIGHT_EVENT and r.get('session_id') not in disaring:
            yield r


def sesi_ditandai():
    """Rincian sesi yang ditandai manual - buat panel "data uji" di Command
    Center, supaya penandaan bisa ditinjau ulang dan dibatalkan. Sesi yang
    kesentuh Dev Mode TIDAK ikut: itu otomatis dan gak perlu ditinjau."""
    out = []
    for r in fetch_rows(event_type=TANDA_UJI_EVENT):
        p = r.get('payload') or {}
        out.append({
            'session_id': r.get('session_id'),
            'module_slug': r.get('module_slug'),
            'learner_id': p.get('learner_id'),
            'learner_name': p.get('learner_name'),
            'alasan': p.get('alasan') or '',
            'ditandai_pada': r.get('created_at'),
        })
    out.sort(key=lambda x: x['ditandai_pada'] or '', reverse=True)
    return out


def tandai_sesi(sesi, alasan=''):
    """Tandai sesi sebagai bukan-peserta. `sesi` = daftar dict berisi
    session_id (wajib) + module_slug/learner_id/learner_name (buat ditampilkan
    balik waktu ditinjau). Sesi yang sudah ditandai dilewati, jadi menekan
    tombolnya dua kali gak bikin penanda kembar."""
    if not READY:
        raise RuntimeError('SUPABASE_SERVICE_ROLE_KEY belum diset di project backend Vercel.')
    sudah = {r['session_id'] for r in fetch_rows(columns='session_id', event_type=TANDA_UJI_EVENT)
             if r.get('session_id')}
    baris = []
    for s in sesi:
        sid = (s or {}).get('session_id')
        if not sid or sid in sudah:
            continue
        sudah.add(sid)
        baris.append({
            'module_slug': s.get('module_slug') or '(tidak diketahui)',
            'session_id': sid,
            'learner_id': None,
            'learner_name': None,
            'event_type': TANDA_UJI_EVENT,
            'payload': {
                'learner_id': s.get('learner_id'),
                'learner_name': s.get('learner_name'),
                'alasan': (alasan or '')[:300],
            },
        })
    if not baris:
        return 0
    res = requests.post(
        f'{SUPABASE_URL}/rest/v1/modul_activity',
        params={}, headers={**_headers(), 'Prefer': 'return=minimal'},
        json=baris, timeout=30,
    )
    res.raise_for_status()
    return len(baris)


def batalkan_tanda(session_ids):
    """Batalkan penandaan: yang dihapus CUMA baris penandanya, data aktivitas
    pesertanya tidak pernah disentuh."""
    if not READY:
        raise RuntimeError('SUPABASE_SERVICE_ROLE_KEY belum diset di project backend Vercel.')
    n = 0
    for sid in session_ids or []:
        if not sid:
            continue
        res = requests.delete(
            f'{SUPABASE_URL}/rest/v1/modul_activity',
            params={'session_id': f'eq.{sid}', 'event_type': f'eq.{TANDA_UJI_EVENT}'},
            headers={**_headers(), 'Prefer': 'return=minimal'}, timeout=30,
        )
        res.raise_for_status()
        n += 1
    return n


# Catatan Co-creation. Tiap perubahan (tulis/sunting/hapus) dikirim sebagai
# baris BARU dengan id catatan yang sama - tabelnya append-only, gak pernah
# di-UPDATE. Jadi "isi catatan sekarang" = baris ber-`rev` TERBESAR untuk tiap
# id. `rev` (waktu diubah) sengaja beda dari `ts` (waktu dibuat, dipakai
# mengurut) - lihat penjelasan lengkapnya di bagian CO-CREATION di
# shell-template.html.
COCREATION_EVENT = 'cocreation_note'


def _rev(payload):
    """Nomor revisi catatan. Jatuh balik ke `ts` buat catatan yang ditulis
    sebelum `rev` ada, supaya tetap bisa dibandingkan."""
    return payload.get('rev') or payload.get('ts') or 0


def _gabung_catatan(rows):
    """Peras baris event jadi satu catatan per id: yang ts-nya terbesar menang.

    Baris bertanda `deleted` ikut menang kalau dia yang terbaru - itu batu
    nisan, dan harus tetap mengalahkan versi lama yang masih berisi teks.
    Kalau tidak, catatan yang sudah dihapus peserta hidup lagi begitu ditarik
    dari server di perangkat lain.
    """
    terbaru = {}
    for r in rows:
        if r.get('event_type') != COCREATION_EVENT:
            continue
        p = r.get('payload') or {}
        nid = p.get('id')
        if not nid:
            continue
        lama = terbaru.get(nid)
        if lama is None or _rev(p) > _rev(lama):
            terbaru[nid] = p
    return terbaru


def cocreation_notes_for_learner(module_slug, learner_id):
    """Semua catatan HIDUP milik satu peserta di satu modul.

    Dipakai modul buat menarik balik catatannya sendiri (jalur ini yang bikin
    catatan tahan ganti perangkat). Batu nisan tidak ikut dikirim - modul
    cukup tau mana yang masih ada.
    """
    rows = fetch_rows(module_slug=module_slug, learner_id=learner_id,
                      columns='event_type,payload', event_type=COCREATION_EVENT)
    catatan = _gabung_catatan(rows)
    return sorted(
        [n for n in catatan.values() if not n.get('deleted')],
        key=lambda n: n.get('ts') or 0)


def cocreation_tree(module_slug=None):
    """Catatan Co-creation bertingkat: Modul -> Section -> Slide -> catatan.

    `module_slug=None` = SEMUA modul dalam satu layar (buat pelatihan yang
    dipecah jadi beberapa modul terpisah); diisi = cuma modul itu.

    URUTANNYA MENGIKUTI ALUR MATERI, bukan jumlah catatan. Versi pertama
    fungsi ini mengurut dari slide yang paling banyak dicatat - hasilnya satu
    section bisa TERPECAH ke dua tempat di daftar yang sama (slide ramai di
    atas, slide sepi di bawah), jadi pertanyaan "section mana saja yang ada
    catatannya" justru gak kejawab. Sinyal "paling ramai" tetap dipertahankan,
    tapi sebagai PENANDA (`slide_terramai`), bukan sebagai urutan.

    Cara mengurut section: dari nomor slide TERKECIL di section itu - bukan
    dari id section. Nomor slide memang sudah dinomori ulang mengikuti urutan
    section lalu urutan slide (renumberModule di types.ts), jadi ini selalu
    cocok dengan alur modul, apa pun skema id section-nya.
    """
    rows = _tanpa_uji(fetch_rows(
        module_slug=module_slug,
        columns='module_slug,learner_id,learner_name,event_type,payload',
        event_type=COCREATION_EVENT))

    nama_per_nip = {}
    for r in rows:
        if r.get('learner_id') and r.get('learner_name'):
            nama_per_nip[r['learner_id']] = r['learner_name']

    # Digabung per (modul, peserta): id catatan dibuat di sisi klien, jadi dua
    # peserta bisa saja punya id yang sama - kalau digabung mentah, catatan
    # orang lain saling menimpa.
    per_pemilik = {}
    for r in rows:
        kunci = (r.get('module_slug'), r.get('learner_id') or '(tanpa identitas)')
        per_pemilik.setdefault(kunci, []).append(r)

    modul = {}
    for (slug, nip), baris in per_pemilik.items():
        for n in _gabung_catatan(baris).values():
            if n.get('deleted'):
                continue
            m = modul.setdefault(slug, {'module_slug': slug, '_sections': {}})
            sec_id = n.get('section') or ''
            sec = m['_sections'].setdefault(sec_id, {
                'section': sec_id,
                'judul_section': n.get('judulSection') or '',
                '_slides': {},
            })
            num = n.get('slide')
            sl = sec['_slides'].setdefault(num, {
                'slide': num,
                'judul': n.get('judul') or f'Slide {num}',
                'catatan': [],
            })
            sl['catatan'].append({
                'learner_id': nip,
                'nama': nama_per_nip.get(nip) or '',
                'text': n.get('text') or '',
                'ts': n.get('ts') or 0,
            })

    judul_slug, _ = _judul_per_slug()
    # Kapan tiap modul PERTAMA dipakai - dipakai mengurut modul mengikuti
    # jalannya pelatihan, karena antar-modul gak ada urutan bawaan apa pun
    # (slug itu acak, judul belum tentu bernomor).
    pertama = {}
    for r in _tanpa_uji(fetch_rows(columns='module_slug,created_at', event_type='session_start')):
        s = r['module_slug']
        if s not in pertama or r['created_at'] < pertama[s]:
            pertama[s] = r['created_at']

    out = []
    for slug, m in modul.items():
        sections = []
        for sec in m['_sections'].values():
            slides = sorted(sec.pop('_slides').values(),
                            key=lambda s: s['slide'] if s['slide'] is not None else 0)
            for sl in slides:
                sl['catatan'].sort(key=lambda c: c['ts'])
                sl['jumlah_catatan'] = len(sl['catatan'])
                sl['jumlah_peserta'] = len({c['learner_id'] for c in sl['catatan']})
            sec['slides'] = slides
            sec['jumlah_catatan'] = sum(s['jumlah_catatan'] for s in slides)
            sec['jumlah_peserta'] = len({c['learner_id'] for s in slides for c in s['catatan']})
            sec['_slide_min'] = slides[0]['slide'] if slides and slides[0]['slide'] is not None else 0
            sections.append(sec)
        sections.sort(key=lambda x: x.pop('_slide_min'))

        semua_slide = [s for sec in sections for s in sec['slides']]
        terramai = max(semua_slide, key=lambda s: s['jumlah_catatan']) if semua_slide else None
        judul_list = judul_slug.get(slug, [])
        out.append({
            'module_slug': slug,
            # Kalau satu slug ternyata dipakai beberapa judul modul (project
            # didaur ulang), semuanya disebut - jangan diam-diam pilih satu.
            'judul_modul': ' / '.join(judul_list) if judul_list else slug,
            'kemungkinan_bentrok': len(judul_list) > 1,
            'sections': sections,
            'jumlah_catatan': sum(sec['jumlah_catatan'] for sec in sections),
            'jumlah_peserta': len({c['learner_id'] for sec in sections
                                   for s in sec['slides'] for c in s['catatan']}),
            'slide_terramai': None if terramai is None else {
                'slide': terramai['slide'],
                'judul': terramai['judul'],
                'jumlah_catatan': terramai['jumlah_catatan'],
            },
            '_pertama': pertama.get(slug, ''),
        })
    out.sort(key=lambda m: (m.pop('_pertama') or '', m['module_slug']))
    return out


def _judul_per_slug():
    """Dua peta: module_slug -> daftar judul modul yang pernah muncul, dan
    session_id -> judul modul sesi itu.

    Kenapa penting: `slug` itu identitas PROJECT di builder, bukan identitas
    modul. Kalau satu project didaur ulang (diedit jadi modul beda lalu
    di-export lagi), dua file modul yang beda hidup di LMS dengan slug SAMA →
    datanya nyampur di bawah satu slug. Satu slug dengan >1 judul modul =
    tanda bentrok itu. Diambil dari payload session_start (1 baris per sesi,
    jauh lebih sedikit dari total event) biar gak berat. Peta per-sesi dipakai
    list_modules buat MEMECAH slug yang bentrok jadi satu entri per judul.
    """
    rows = _tanpa_uji(
        fetch_rows(columns='module_slug,session_id,payload', event_type='session_start'))
    judul = {}
    per_sesi = {}
    for r in rows:
        p = r.get('payload') or {}
        t = (p.get('module_title') or '').strip()
        if t:
            judul.setdefault(r['module_slug'], set()).add(t)
            per_sesi[r['session_id']] = t
    return {slug: sorted(s) for slug, s in judul.items()}, per_sesi


def list_modules():
    """Ringkasan per modul buat layar utama Command Center.

    Kuncinya (slug, judul_modul), BUKAN slug saja. Satu slug yang kepakai
    beberapa judul modul (project didaur ulang / JSON-nya diimpor di dua
    tempat) dipecah jadi satu entri per judul, karena itu memang dua modul
    berbeda yang masing-masing perlu diakses & diselesaikan sendiri. Slug
    normal tetap keluar sebagai satu entri, persis seperti sebelumnya.

    Sesi yang module_title-nya gak pernah terekam (modul di-export sebelum
    judulnya ikut dikirim) dikumpulkan di entri judul=None - dihitung, bukan
    dibuang: kalau disembunyiin, jumlah peserta di layar jadi lebih kecil dari
    yang sebenarnya tanpa ada yang sadar.
    """
    # Cuma baris session_start (satu per sesi), BUKAN seluruh tabel. Dulu
    # layar pembuka ini menarik SEMUA event - tiap slide_view, detak video,
    # klik - cuma buat menghitung sesi & peserta, dan itulah yang bikin
    # membuka Command Center bisa hampir semenit begitu datanya menumpuk.
    # Sesi, peserta, dan waktu mulai sesi sudah lengkap di session_start;
    # judul modulnya pun ikut di payload, jadi tarikan _judul_per_slug yang
    # dulu terpisah ikut terlebur di sini. Harganya: `rows` sekarang jumlah
    # SESI, dan last_seen = sesi terakhir DIMULAI, bukan event terakhir.
    starts = _tanpa_uji(fetch_rows(
        columns='module_slug,session_id,learner_id,created_at,payload',
        event_type='session_start'))
    judul_map, judul_sesi = {}, {}
    for r in starts:
        t = ((r.get('payload') or {}).get('module_title') or '').strip()
        if t:
            judul_map.setdefault(r['module_slug'], set()).add(t)
            judul_sesi[r['session_id']] = t
    judul_map = {slug: sorted(v) for slug, v in judul_map.items()}
    by_key = {}
    for r in starts:
        slug = r['module_slug']
        bentrok = len(judul_map.get(slug, [])) > 1
        # Cuma slug bentrok yang dipecah. Buat slug normal, judul di kunci
        # dibiarkan None supaya satu slug = satu entri walau judulnya sempat
        # ganti ejaan/spasi - pemecahan cuma berguna kalau memang ada dua modul.
        judul = judul_sesi.get(r['session_id']) if bentrok else None
        m = by_key.setdefault((slug, judul), {
            'module_slug': slug, 'module_title': judul, 'rows': 0,
            '_sessions': set(), '_learners': set(),
            'first_seen': r['created_at'], 'last_seen': r['created_at'],
        })
        m['rows'] += 1
        m['_sessions'].add(r['session_id'])
        if r.get('learner_id'):
            m['_learners'].add(r['learner_id'])
        if r['created_at'] < m['first_seen']:
            m['first_seen'] = r['created_at']
        if r['created_at'] > m['last_seen']:
            m['last_seen'] = r['created_at']

    out = []
    for m in by_key.values():
        judul = judul_map.get(m['module_slug'], [])
        out.append({
            'module_slug': m['module_slug'],
            # Judul modul entri INI kalau slug-nya dipecah; None kalau slug
            # normal (atau kalau sesinya gak pernah merekam judul). Dipakai
            # frontend buat menyaring sesi milik entri ini saja.
            'module_title': m['module_title'],
            'rows': m['rows'],
            'sessions': len(m['_sessions']),
            'learners': len(m['_learners']),
            'first_seen': m['first_seen'],
            'last_seen': m['last_seen'],
            'judul_modul': judul,
            # >1 judul di bawah satu slug = project didaur ulang, datanya
            # nyampur. Tetap ditandai walau entrinya sudah dipecah: yang
            # dipecah cuma tabel sesi, sedangkan data mentah & catatan
            # Co-creation masih nempel per slug.
            'kemungkinan_bentrok': len(judul) > 1,
        })
    out.sort(key=lambda m: m['last_seen'], reverse=True)
    return out


# ---------------------------------------------------------------------------
# Pola interaksi tidak lazim (kemungkinan dikendalikan program / AI)
#
# Modul ngirim angka mentah kumulatif (event pola_interaksi, lihat polaKirim
# di shell-template.html). Penilaiannya SENGAJA di sini, bukan di modul:
# ambang bisa disetel ulang tanpa export ulang semua modul yang sudah beredar.
#
# Prinsip: tiap sinyal punya bobot; badge baru muncul kalau
# skor >= POLA_AMBANG. Sinyal yang hampir mustahil dari manusia (webdriver,
# klik buatan script) bobotnya cukup sendiri; sinyal statistik butuh teman.
# Tiap sinyal statistik baru dinilai setelah sampelnya cukup - 3-4 klik
# kebetulan rapi bukan bukti apa-apa.
POLA_AMBANG = 3
POLA_MIN_KLIK = 15


def _tegur_catat(tg, t, p):
    """Kumpulkan event teguran_ai / teguran_ai_respon satu sesi ke tg (dict)."""
    if t == 'teguran_ai':
        tg['n'] = max(tg.get('n', 0), p.get('ke') or 0)
    elif t == 'teguran_ai_respon' and p.get('respon') == 'verifikasi_salah':
        tg['salah'] = tg.get('salah', 0) + 1
    elif t == 'teguran_ai_respon' and p.get('respon') == 'verifikasi_irama':
        tg['irama'] = tg.get('irama', 0) + 1


def _nilai_pola(p, tegur=None):
    """payload pola_interaksi terakhir sebuah sesi (+ teguran yang dimunculkan
    modul ke peserta) -> {skor, alasan, ditandai} atau None."""
    if not p and not (tegur and tegur.get('n')):
        return None
    p = p or {}
    skor, alasan = 0, []

    def tambah(bobot, teks):
        nonlocal skor
        skor += bobot
        alasan.append(teks)

    if p.get('wd'):
        tambah(3, 'Peramban melaporkan dirinya sedang dikendalikan alat otomatis')
    tt = p.get('tidak_tepercaya') or 0
    if tt >= 3:
        tambah(3, f'{tt} klik dibuat oleh program, bukan klik asli')
    n_pindah, lompat = p.get('n_pindah') or 0, p.get('melompat') or 0
    if n_pindah >= POLA_MIN_KLIK and lompat / n_pindah >= 0.6:
        tambah(2, f'Kursor "melompat" langsung ke tombol tanpa digerakkan ({lompat} dari {n_pindah} klik)')
    n_tekan, kilat = p.get('n_tekan') or 0, p.get('tekan_kilat') or 0
    if n_tekan >= POLA_MIN_KLIK and kilat / n_tekan >= 0.6:
        tambah(2, f'Tombol mouse ditekan-lepas secepat kilat (< 15 ms) di {kilat} dari {n_tekan} klik')
    n_tombol, t_kilat = p.get('n_tombol') or 0, p.get('tombol_kilat') or 0
    if n_tombol >= POLA_MIN_KLIK and t_kilat / n_tombol >= 0.6:
        tambah(3, f'Tombol keyboard (Tab/Enter/panah) ditekan-lepas secepat kilat (< 15 ms) di {t_kilat} dari {n_tombol} tekanan')
    n_pos = p.get('n_pos') or 0
    persis = p.get('tengah_persis') or 0
    rms = p.get('rms_pos')
    if n_pos >= POLA_MIN_KLIK and ((rms is not None and rms < 0.05) or persis / n_pos >= 0.6):
        tambah(2, f'Klik selalu tepat di titik tengah tombol ({persis} dari {n_pos} klik persis di tengah)')
    n_jeda, cv = p.get('n_jeda') or 0, p.get('cv_jeda')
    if n_jeda >= 20 and cv is not None and cv < 0.15:
        tambah(1, f'Jeda antar-klik sangat seragam (rata-rata {round((p.get("jeda_rata_ms") or 0) / 1000, 1)} detik)')
    tanpa_ketik = p.get('huruf_tanpa_ketik') or 0
    if tanpa_ketik >= 150:
        tambah(2, f'{tanpa_ketik} huruf masuk ke isian tanpa ada tombol keyboard ditekan')
    tempel = p.get('huruf_tempel') or 0
    if tempel >= 150:
        tambah(1, f'{tempel} huruf jawaban ditempel (copy-paste) dari tempat lain')
    # Modul sendiri sudah menilai pola ini lewat ambang dan menegur peserta di
    # layar (tegurCek di shell-template.html) - itu cukup untuk ditandai.
    if tegur and tegur.get('n'):
        salah, irama = tegur.get('salah') or 0, tegur.get('irama') or 0
        rinci = [x for x in (
            f'verifikasi salah {salah} kali' if salah else '',
            f'irama ketikan tidak wajar {irama} kali' if irama else '',
        ) if x]
        tambah(POLA_AMBANG, f'Modul menegur peserta {tegur["n"]} kali karena terindikasi AI'
               + (f' ({", ".join(rinci)})' if rinci else ''))
    return {'skor': skor, 'alasan': alasan, 'ditandai': skor >= POLA_AMBANG}


def _pola_terbaru(lama, baru):
    """Kiriman pola_interaksi itu kumulatif - yang terakhir paling lengkap.
    Urutan baris dari database belum tentu urut waktu, jadi pilih yang
    sampelnya paling banyak."""
    if lama is None:
        return baru
    def ukuran(x):
        return (x.get('n_tekan') or 0) + (x.get('n_pos') or 0) + (x.get('huruf_masuk') or 0) + (x.get('huruf_tempel') or 0) + (x.get('tidak_tepercaya') or 0)
    return baru if ukuran(baru) >= ukuran(lama) else lama


def summarize_sessions(module_slug):
    """Satu baris per sesi belajar — bentuk yang paling langsung kepakai buat
    analisis habit (siapa, berapa lama, sejauh mana, skor berapa)."""
    rows = _tanpa_uji(fetch_rows(module_slug=module_slug))
    sessions = {}
    for r in rows:
        s = sessions.setdefault(r['session_id'], {
            'session_id': r['session_id'],
            'module_slug': r['module_slug'],
            'learner_name': None, 'learner_id': None,
            'identity_source': None,
            'module_title': None,
            # Total slide KONTEN modul ini (ditanam saat export). None kalau
            # modulnya di-export sebelum fitur ini ada - gak ada cara nebak
            # dari data lama, jadi jujur ditandai "gak diketahui" bukan 0.
            'total_slide': None,
            # Total blok video/YouTube di modul ini (ditanam saat export,
            # TIDAK termasuk Instagram - itu gak mungkin diamati sama sekali,
            # lihat catatan di generator.py). None = modul lama sebelum fitur
            # ini ada, bukan "gak punya video".
            'total_video': None,
            # Total blok Articulate terpasang di modul ini (ditanam saat
            # export). None = modul lama sebelum fitur ini ada, BUKAN "gak
            # punya paket" - dibedain biar kolomnya bisa jujur nampilin "-".
            'total_articulate': None,
            'mulai': r['created_at'], 'selesai': r['created_at'],
            'durasi_total_ms': 0, 'durasi_terekam_ms': 0,
            'jumlah_slide_dilihat': 0, 'jumlah_interaksi': 0,
            'kuis_dijawab': 0, 'kuis_benar': 0, 'kuis_diulang': 0,
            'kuis_gagal': 0,
            'peringatan_baca_cepat': 0, 'peringatan_diabaikan': 0,
            # Knowledge Check (blok cek-paham inline, TIDAK mengunci). Dihitung
            # TERPISAH dari kuis section biar angka "gagal kuis" tetap bersih.
            'kc_dijawab': 0, 'kc_benar': 0,
            # Catatan Co-creation yang DISENTUH di sesi ini (ditulis atau
            # diubah). Pakai set id, bukan penghitung: satu catatan yang
            # disunting tiga kali di sesi yang sama tetap satu catatan.
            '_catatan_ids': set(),
            'perangkat': None,
            '_ada_session_end': False,
            # Nomor slide KONTEN unik yang pernah dibuka (bukan kunjungan) -
            # buat bedain "diulang" (jumlah_slide_dilihat > total_slide) dari
            # "ada yang gak pernah disentuh sama sekali" (slide_unik < total_slide).
            '_slide_unik': set(),
            # blockId -> persen TERJAUH yang pernah dicapai video itu (event
            # video_progress bisa nembak beberapa kali per blok - jeda-lanjut,
            # nonton ulang - makanya diambil nilai MAX-nya, bukan yang terakhir).
            '_video_max': {},
            # blockId -> nomor slide rumah video itu (dikirim tiap checkpoint,
            # sama di semua baris blok yang sama - dipakai buat label
            # "Slide N" di rincian per-video Command Center, bukan cuma
            # rata-rata gabungan semua video.
            '_video_slide': {},
            # blockId -> rate TERTINGGI yang pernah dilaporkan dipercepat
            # (shell cuma ngirim field ini kalau > 1.01x - lihat maxRate di
            # shell-template.html). Cuma naik, alasannya sama kayak _video_max:
            # sekali kepergok dipercepat, tetap kepergok walau putaran
            # berikutnya ditonton normal.
            '_video_rate': {},
            # blockId yang PERNAH kepergok ada lompatan di wilayah yang belum
            # pernah dicapai (bukan maju-mundur nyari bagian yang SUDAH
            # ditonton - itu wajar, gak ditandai). Set, bukan dict: sekali
            # kejadian sudah cukup buat menandai videonya.
            '_video_skip': set(),
            # blockId paket Articulate yang PERNAH dilaporkan selesai. Pakai
            # set, bukan penghitung: satu paket bisa nembak completed berkali-
            # kali (peserta buka ulang, atau SCORM di dalamnya ngirim status
            # dua kali) dan itu tetap satu paket yang sama.
            '_articulate_selesai': set(),
            # Menit aktif & klik objek DI DALAM paket Articulate (event
            # articulate_aktif, lihat artFlushTrack di shell-template.html).
            # _art_rekam = modul ini di-export SESUDAH perekamnya ada (flag
            # art_aktif di session_start). Tanpa flag itu angkanya jujur None
            # ("-"), bukan 0: modul lama memang gak pernah merekamnya.
            '_art_rekam': False, '_art_ms': 0, '_art_klik': 0,
            # (blok, idObjek) - objek berbeda yang pernah diklik.
            '_art_objek': set(),
            # Penyebut "x/y klik objek": total objek bisa-diklik di semua paket
            # modul ini, dibaca dari isi paketnya waktu export. None = gak
            # diketahui (modul lama / paket Rise) -> tampil tanpa "/y".
            'articulate_total_objek': None,
            # Rincian tiap kejadian reading_warning (section + nomor slide
            # persis yang ketangkap + pilihan peserta) - beda dari
            # peringatan_baca_cepat/peringatan_diabaikan yang cuma angka
            # agregat. Ditembak SEKALI per section (gerbang quizWarnShown di
            # shell-template.html), jadi ini otomatis sudah "percobaan
            # pertama saja" - gak ada duplikat dari percobaan kuis berikutnya.
            '_peringatan_detail': [],
            '_pola': None,
            '_tegur': {},
        })
        if r.get('learner_name'):
            s['learner_name'] = r['learner_name']
        if r.get('learner_id'):
            s['learner_id'] = r['learner_id']
        if r['created_at'] < s['mulai']:
            s['mulai'] = r['created_at']
        if r['created_at'] > s['selesai']:
            s['selesai'] = r['created_at']

        p = r.get('payload') or {}
        t = r['event_type']
        if t == 'session_start':
            s['identity_source'] = p.get('identity_source')
            s['perangkat'] = p.get('screen')
            # Judul modul saat sesi ini direkam. Kalau satu slug ternyata
            # berisi beberapa judul (project didaur ulang), kolom inilah yang
            # dipakai buat misahin sesi milik modul yang mana.
            s['module_title'] = p.get('module_title')
            s['total_slide'] = p.get('total_slide')
            s['total_video'] = p.get('total_video')
            s['total_articulate'] = p.get('total_articulate')
            s['_art_rekam'] = bool(p.get('art_aktif'))
            s['articulate_total_objek'] = p.get('art_total_objek')
        elif t == 'video_progress':
            block = p.get('block')
            persen = p.get('persen')
            if block and persen is not None:
                prev = s['_video_max'].get(block, 0)
                if persen > prev:
                    s['_video_max'][block] = persen
                if p.get('slide') is not None:
                    s['_video_slide'][block] = p.get('slide')
                if p.get('rate') and p['rate'] > s['_video_rate'].get(block, 0):
                    s['_video_rate'][block] = p['rate']
                if p.get('skip'):
                    s['_video_skip'].add(block)
        elif t == 'session_end':
            s['durasi_total_ms'] = max(s['durasi_total_ms'], p.get('total_ms') or 0)
            s['_ada_session_end'] = True
        elif t == 'slide_view':
            s['jumlah_slide_dilihat'] += 1
            s['durasi_terekam_ms'] += p.get('ms') or 0
            if p.get('kind') == 'slide' and p.get('num') is not None:
                s['_slide_unik'].add(p['num'])
        elif t == 'interaction':
            s['jumlah_interaksi'] += 1
        elif t == 'quiz_answer':
            s['kuis_dijawab'] += 1
            if p.get('benar'):
                s['kuis_benar'] += 1
        elif t == 'quiz_retry':
            s['kuis_diulang'] += 1
        elif t == 'quiz_submit':
            # Sumber yang lebih tepat buat "berapa kali gagal" dibanding
            # kuis_diulang (klik tombol Ulangi): tombol Ulangi cuma muncul
            # kalau gagal (lihat shell-template.html), TAPI peserta yang gagal
            # lalu langsung nutup modul tanpa pernah klik Ulangi bakal kehitung
            # 0 kali gagal kalau sumbernya klik tombol - padahal dia beneran
            # gagal 1x. quiz_submit tercatat setiap kali submit ditekan,
            # terlepas peserta lanjut ngulang atau nyerah di situ.
            if p.get('lulus') is False:
                s['kuis_gagal'] += 1
        elif t == 'reading_warning':
            # Ditembak sekali per section, pas peserta ketangkap ngeklik-
            # lewat slide terlalu cepat (< 50% waktu baca minimum Brysbaert)
            # sebelum percobaan kuis pertama bagian itu.
            s['peringatan_baca_cepat'] += 1
            if p.get('choice') == 'yakin':
                s['peringatan_diabaikan'] += 1
            s['_peringatan_detail'].append({
                'section': p.get('section'),
                'slides': p.get('slides') or [],
                'choice': p.get('choice'),
            })
        elif t == 'kc_answer':
            # Jawaban blok Knowledge Check (cek paham inline). Direkam tiap
            # jawaban, benar maupun salah - TERPISAH dari kuis section.
            s['kc_dijawab'] += 1
            if p.get('benar'):
                s['kc_benar'] += 1
        elif t == COCREATION_EVENT:
            if p.get('id') and not p.get('deleted'):
                s['_catatan_ids'].add(p['id'])
        elif t == 'articulate_selesai':
            # Paket Articulate ngasih tau "completed/passed" lewat SHIM SCORM
            # kita (lihat artMarkDone di shell-template.html). Sebelum ini
            # event-nya kerekam di tabel tapi gak pernah dibaca siapa pun -
            # jadi paket Articulate, satu-satunya blok yang isinya kita gak
            # bisa amati sama sekali dari luar, malah jadi blok yang paling
            # gak kelihatan di Command Center.
            if p.get('blok'):
                s['_articulate_selesai'].add(p['blok'])
        elif t == 'pola_interaksi':
            s['_pola'] = _pola_terbaru(s['_pola'], p)
        elif t in ('teguran_ai', 'teguran_ai_respon'):
            _tegur_catat(s['_tegur'], t, p)
        elif t == 'articulate_aktif':
            s['_art_rekam'] = True
            s['_art_ms'] += p.get('ms') or 0
            s['_art_klik'] += p.get('klik') or 0
            for x in p.get('objek') or []:
                s['_art_objek'].add((p.get('blok'), x))

    out = list(sessions.values())
    for s in out:
        ada_end = s.pop('_ada_session_end')
        s['jumlah_slide_unik'] = len(s.pop('_slide_unik'))
        # "Berapa video yang DIMULAI" (persen tercatat > 0, apa pun) dari
        # total video di modul ini, + rata-rata seberapa jauh video yang
        # DIMULAI itu ditonton. Video yang gak pernah disentuh gak masuk
        # rata-rata (bukan dianggap 0%) - itu urusan kolom "dimulai", bukan
        # bikin rata-ratanya keliatan jelek gara-gara video yang emang gak
        # dibuka sama sekali.
        video_max = s.pop('_video_max')
        video_slide = s.pop('_video_slide')
        video_rate = s.pop('_video_rate')
        video_skip = s.pop('_video_skip')
        s['video_dimulai'] = len(video_max)
        s['video_rata_persen'] = round(sum(video_max.values()) / len(video_max)) if video_max else None
        # Rincian PER VIDEO (bukan cuma rata-rata gabungan) - video_rata_persen
        # di atas gampang menyamarkan satu video yang beneran gak ditonton di
        # antara yang lain ditonton penuh. Diurutkan dari yang paling rendah
        # duluan (paling perlu ditinjau), sama seperti pola peringatan_detail.
        # rate/skip: None/False kalau videonya ditonton wajar - frontend
        # (VideoRincian di CommandCenter.tsx) yang nerjemahin ke kalimat.
        s['video_detail'] = sorted(
            [{'slide': video_slide.get(b), 'persen': p,
              'rate': video_rate.get(b), 'skip': b in video_skip}
             for b, p in video_max.items()],
            key=lambda d: d['persen'])
        s['catatan'] = len(s.pop('_catatan_ids'))
        s['articulate_selesai'] = len(s.pop('_articulate_selesai'))
        art_rekam, art_ms, art_klik, art_objek = s.pop('_art_rekam'), s.pop('_art_ms'), s.pop('_art_klik'), s.pop('_art_objek')
        ada_art = art_rekam and bool(s['total_articulate'])
        s['articulate_aktif_menit'] = round(art_ms / 60000, 1) if ada_art else None
        s['articulate_klik'] = art_klik if ada_art else None
        s['articulate_klik_unik'] = len(art_objek) if ada_art else None
        s['peringatan_detail'] = s.pop('_peringatan_detail')
        # None = modul lama (belum merekam pola) atau belum ada klik sama sekali.
        s['pola_tidak_lazim'] = _nilai_pola(s.pop('_pola'), s.pop('_tegur'))
        # Kalau sesi ditutup paksa (tab dibunuh HP), session_end gak pernah
        # terkirim -> total_ms 0. Pakai jumlah durasi slide sebagai gantinya
        # biar barisnya tetap kepakai, bukan kebuang.
        if not s['durasi_total_ms']:
            s['durasi_total_ms'] = s['durasi_terekam_ms']
        s['durasi_menit'] = round(s['durasi_total_ms'] / 60000, 1)
        # "Tatap layar" = waktu tab ini beneran KELIHATAN aktif (dari
        # slide_view, yang berhenti dihitung begitu visibilitychange jadi
        # 'hidden'). Lebih jujur buat ditampilkan sebagai durasi utama
        # daripada durasi_menit total: peserta yang tab-nya dibiarkan
        # kebuka sambil ditinggal lama akan keliatan durasi TOTAL-nya
        # besar padahal dia gak natap sama sekali.
        s['durasi_tatap_layar_menit'] = round(s['durasi_terekam_ms'] / 60000, 1)
        # "Ditinggal" = selisihnya. Cuma bermakna kalau session_end beneran
        # kekirim (barulah durasi_total_ms itu independen dari
        # durasi_terekam_ms) - kalau enggak, durasi_total sengaja DIPINJEM
        # dari durasi_terekam di atas, jadi selisihnya bakal 0 palsu, bukan
        # "gak pernah ditinggal". None di sini artinya "gak bisa dihitung",
        # bukan "nol menit".
        if ada_end:
            s['durasi_ditinggal_menit'] = round(
                max(0, s['durasi_total_ms'] - s['durasi_terekam_ms']) / 60000, 1)
        else:
            s['durasi_ditinggal_menit'] = None
    out.sort(key=lambda s: s['mulai'], reverse=True)
    return out


def summarize_learners():
    """Satu baris per PESERTA, lintas semua modul.

    Kenapa ini ada: satu pelatihan biasanya dipecah jadi beberapa modul =
    beberapa SCORM terpisah = beberapa module_slug. Tampilan per-modul gak
    bisa jawab "si A ini udah nyelesain modul apa aja, total berapa lama" —
    tanpa view ini orang harus unduh tiap CSV dan nge-join sendiri di Excel.

    Digabung pakai learner_id (NIP), BUKAN nama: nama yang diketik manual
    bervariasi ("Budi Santoso" / "budi santoso" / "Budi S.") dan bakal mecah
    satu orang jadi beberapa baris. Varian nama yang pernah dipakai tetap
    dikumpulin di `nama_varian` supaya kalau satu NIP muncul dengan nama yang
    beda-beda jauh, itu keliatan (bisa jadi tanda NIP-nya salah ketik / dipakai
    berdua), bukan disembunyiin.
    """
    # Kolom 'id' dan 'client_ts' gak pernah dibaca fungsi ini - sebelumnya
    # ikut ketarik karena select='*'. Di tarikan seluruh tabel, kolom yang gak
    # kepakai itu bayarannya nyata: byte di jaringan dan objek di memori.
    by_session = {}
    for r in _tanpa_uji_iter(iter_rows(
            columns='module_slug,session_id,learner_id,learner_name,event_type,payload,created_at')):
        by_session.setdefault(r['session_id'], []).append(r)

    learners = {}
    for sess_rows in by_session.values():
        nip = None
        nama = None
        slug = sess_rows[0]['module_slug']
        source = None
        mulai = sess_rows[0]['created_at']
        total_ms = 0
        terekam_ms = 0
        ada_end = False
        slide = 0
        inter = 0
        kuis_dijawab = 0
        kuis_benar = 0
        kuis_gagal = 0
        # Tiap penyerahan kuis di sesi ini, per section. Dipisah dari
        # kuis_benar/kuis_dijawab (yang menghitung PER SOAL lintas modul):
        # yang dibutuhkan wali program adalah NILAI per modul, dan nilai cuma
        # ada di tingkat penyerahan, bukan di tingkat soal.
        submit_sesi = []
        peringatan_baca_cepat = 0
        peringatan_diabaikan = 0
        kc_dijawab = 0
        kc_benar = 0
        total_video_modul = None
        total_articulate_modul = None
        articulate_sesi = set()
        art_rekam_sesi = False
        art_ms_sesi = 0
        art_klik_sesi = 0
        art_objek_sesi = set()
        art_total_objek_modul = None
        pola_sesi = None
        tegur_sesi = {}
        catatan_sesi = []
        video_max_sesi = {}
        video_slide_sesi = {}
        video_rate_sesi = {}
        video_skip_sesi = set()
        total_slide_modul = None
        slide_unik_sesi = set()
        peringatan_detail_sesi = []
        for r in sess_rows:
            if r.get('learner_id'):
                nip = r['learner_id']
            if r.get('learner_name'):
                nama = r['learner_name']
            if r['created_at'] < mulai:
                mulai = r['created_at']
            p = r.get('payload') or {}
            t = r['event_type']
            if t == 'session_start':
                source = p.get('identity_source')
                total_slide_modul = p.get('total_slide')
                total_video_modul = p.get('total_video')
                total_articulate_modul = p.get('total_articulate')
                art_rekam_sesi = art_rekam_sesi or bool(p.get('art_aktif'))
                art_total_objek_modul = p.get('art_total_objek')
            elif t == 'video_progress':
                block = p.get('block')
                persen = p.get('persen')
                if block and persen is not None and persen > video_max_sesi.get(block, 0):
                    video_max_sesi[block] = persen
                if block and p.get('slide') is not None:
                    video_slide_sesi[block] = p.get('slide')
                if block and p.get('rate') and p['rate'] > video_rate_sesi.get(block, 0):
                    video_rate_sesi[block] = p['rate']
                if block and p.get('skip'):
                    video_skip_sesi.add(block)
            elif t == 'session_end':
                total_ms = max(total_ms, p.get('total_ms') or 0)
                ada_end = True
            elif t == 'slide_view':
                slide += 1
                terekam_ms += p.get('ms') or 0
                if p.get('kind') == 'slide' and p.get('num') is not None:
                    slide_unik_sesi.add(p['num'])
            elif t == 'interaction':
                inter += 1
            elif t == 'quiz_answer':
                kuis_dijawab += 1
                if p.get('benar'):
                    kuis_benar += 1
            elif t == 'quiz_submit':
                if p.get('lulus') is False:
                    kuis_gagal += 1
                submit_sesi.append({
                    'section': p.get('section'),
                    'skor': p.get('skor') or 0,
                    'total': p.get('total') or 0,
                    # persen & min_lulus_persen baru ada sejak modul bisa
                    # diatur ambang lulusnya. Rekaman lama gak punya keduanya:
                    # persennya dihitung ulang dari skor/total, dan ambangnya
                    # dianggap 100 - itu memang aturan yang berlaku waktu baris
                    # itu dibuat, jadi nilainya tetap dibaca dengan aturan yang
                    # benar, bukan aturan hari ini.
                    'persen': p.get('persen'),
                    'min_lulus': p.get('min_lulus_persen', 100),
                    'maks_percobaan': p.get('maks_percobaan', 0),
                    # Rekaman lama tanpa field ini dibaca sebagai 'gerbang' -
                    # itu memang perilaku modul sebelum mode kuis ada.
                    'mode': p.get('mode') or 'gerbang',
                })
            elif t == 'reading_warning':
                peringatan_baca_cepat += 1
                if p.get('choice') == 'yakin':
                    peringatan_diabaikan += 1
                peringatan_detail_sesi.append({
                    'section': p.get('section'),
                    'slides': p.get('slides') or [],
                    'choice': p.get('choice'),
                })
            elif t == 'kc_answer':
                kc_dijawab += 1
                if p.get('benar'):
                    kc_benar += 1
            elif t == COCREATION_EVENT:
                if p.get('id'):
                    catatan_sesi.append(p)
            elif t == 'articulate_selesai':
                if p.get('blok'):
                    articulate_sesi.add(p['blok'])
            elif t == 'pola_interaksi':
                pola_sesi = _pola_terbaru(pola_sesi, p)
            elif t in ('teguran_ai', 'teguran_ai_respon'):
                _tegur_catat(tegur_sesi, t, p)
            elif t == 'articulate_aktif':
                art_rekam_sesi = True
                art_ms_sesi += p.get('ms') or 0
                art_klik_sesi += p.get('klik') or 0
                for x in p.get('objek') or []:
                    art_objek_sesi.add((p.get('blok'), x))
        if not total_ms:
            total_ms = terekam_ms

        # Sesi tanpa identitas sama sekali (mis. baris probe lama) gak punya
        # kunci gabung — dikelompokkan terpisah, jangan dicampur ke peserta
        # manapun.
        key = nip or '(tanpa identitas)'
        L = learners.setdefault(key, {
            'learner_id': key,
            'nama_varian': [],
            'identity_sources': [],
            'modul': {},
            'jumlah_modul': 0,
            'jumlah_sesi': 0,
            'durasi_total_ms': 0,
            'durasi_terekam_ms': 0,
            'durasi_ditinggal_ms': 0,
            'sesi_tanpa_end': 0,
            'jumlah_slide_dilihat': 0,
            'jumlah_interaksi': 0,
            'kuis_dijawab': 0,
            'kuis_benar': 0,
            'kuis_gagal': 0,
            'peringatan_baca_cepat': 0,
            'peringatan_diabaikan': 0,
            # Rincian tiap kejadian reading_warning, ditag dengan slug modul
            # asalnya (peserta bisa punya beberapa modul) - lihat catatan
            # yang sama di summarize_sessions soal kenapa ini otomatis
            # "percobaan pertama saja".
            'peringatan_detail': [],
            'kc_dijawab': 0,
            'kc_benar': 0,
            'pertama': mulai,
            'terakhir': mulai,
            # (slug, nomor) biar nomor slide yang sama di modul BEDA gak
            # ketuker jadi satu waktu digabung.
            '_slide_unik': set(),
            # (slug, block) - sama alasannya kayak _slide_unik: block id yang
            # kebetulan sama di modul BEDA gak boleh ketuker jadi satu video.
            '_video_max': {},
            # (slug, block) -> nomor slide, dipasangkan sama _video_max buat
            # bangun video_detail (rincian per video, bukan cuma rata-rata).
            '_video_slide': {},
            # (slug, block) -> rate tertinggi / apakah pernah dilompatin -
            # sama kuncinya (dan alasan yang sama) dengan _video_max di atas.
            '_video_rate': {},
            '_video_skip': set(),
            # (slug, block) - block id yang kebetulan sama di modul BEDA gak
            # boleh ketuker jadi satu paket, sama alasannya kayak _video_max.
            '_articulate_selesai': set(),
            # Menit aktif & klik objek Articulate lintas modul - lihat catatan
            # di summarize_sessions. _art_rekam: minimal satu sesinya dari
            # modul yang sudah merekam ini; kalau enggak, tampil None.
            '_art_rekam': False, '_art_ms': 0, '_art_klik': 0,
            # (slug, blok, idObjek)
            '_art_objek': set(),
            # slug -> total objek bisa-diklik modul itu (None = gak diketahui)
            '_art_total_objek': {},
            # Penilaian pola per sesi peserta ini (yang punya data saja).
            '_pola': [],
            # (slug, section) -> nilai kuis: skor terbaik, jumlah percobaan,
            # ambang lulus. Kunci pakai slug juga karena id section ('a','b')
            # jelas-jelas berulang di modul yang beda.
            '_kuis': {},
            # (slug, id) -> payload catatan TERBARU. Digabung di sini, bukan
            # per sesi: satu catatan bisa ditulis di sesi A lalu dihapus di
            # sesi B, dan yang benar adalah keadaan terakhirnya.
            '_catatan': {},
        })
        if nama and nama not in L['nama_varian']:
            L['nama_varian'].append(nama)
        if source and source not in L['identity_sources']:
            L['identity_sources'].append(source)
        m = L['modul'].setdefault(slug, {'sesi': 0, 'durasi_ms': 0, 'total_slide': None, 'total_video': None, 'total_articulate': None})
        m['sesi'] += 1
        m['durasi_ms'] += total_ms
        # total_slide/total_video sama di semua sesi modul ini (baked saat
        # export) - cukup dicatat sekali, gak perlu dijumlah per sesi.
        if total_slide_modul is not None:
            m['total_slide'] = total_slide_modul
        if total_video_modul is not None:
            m['total_video'] = total_video_modul
        if total_articulate_modul is not None:
            m['total_articulate'] = total_articulate_modul
        for blok in articulate_sesi:
            L['_articulate_selesai'].add((slug, blok))
        if art_rekam_sesi and total_articulate_modul:
            L['_art_rekam'] = True
            L['_art_ms'] += art_ms_sesi
            L['_art_klik'] += art_klik_sesi
            for blok, x in art_objek_sesi:
                L['_art_objek'].add((slug, blok, x))
            L['_art_total_objek'][slug] = art_total_objek_modul
        nilai_pola = _nilai_pola(pola_sesi, tegur_sesi)
        if nilai_pola:
            L['_pola'].append(nilai_pola)
        for n in catatan_sesi:
            kunci = (slug, n['id'])
            lama = L['_catatan'].get(kunci)
            if lama is None or _rev(n) > _rev(lama):
                L['_catatan'][kunci] = n
        for sub in submit_sesi:
            if not sub['section'] or not sub['total']:
                continue
            kunci = (slug, sub['section'])
            k = L['_kuis'].setdefault(kunci, {
                'section': sub['section'],
                'skor_terbaik': 0,
                'total': sub['total'],
                'percobaan': 0,
                'min_lulus': sub['min_lulus'],
                'maks_percobaan': sub['maks_percobaan'],
                'mode': sub['mode'],
            })
            k['percobaan'] += 1
            # Cuma naik - kebijakan kantor mengambil nilai TERTINGGI, dan
            # percobaan yang lebih jelek gak boleh menurunkan yang sudah dicapai.
            if sub['skor'] > k['skor_terbaik']:
                k['skor_terbaik'] = sub['skor']
            # Ambang yang dipakai selalu yang TERBARU: kalau wali program
            # menaikkan standar lalu modulnya di-export ulang, penilaian ikut
            # standar baru itu - bukan standar yang kebetulan tercatat duluan.
            k['min_lulus'] = sub['min_lulus']
            k['maks_percobaan'] = sub['maks_percobaan']
            k['mode'] = sub['mode']
            k['total'] = sub['total']
        for num in slide_unik_sesi:
            L['_slide_unik'].add((slug, num))
        for block, persen in video_max_sesi.items():
            key2 = (slug, block)
            if persen > L['_video_max'].get(key2, 0):
                L['_video_max'][key2] = persen
            if block in video_slide_sesi:
                L['_video_slide'][key2] = video_slide_sesi[block]
            if video_rate_sesi.get(block, 0) > L['_video_rate'].get(key2, 0):
                L['_video_rate'][key2] = video_rate_sesi[block]
            if block in video_skip_sesi:
                L['_video_skip'].add(key2)
        L['jumlah_sesi'] += 1
        L['durasi_total_ms'] += total_ms
        L['durasi_terekam_ms'] += terekam_ms
        # Ditinggal cuma bisa dijumlah dari sesi yang session_end-nya beneran
        # kekirim (sama seperti summarize_sessions) - kalau enggak,
        # total_ms sesi itu dipinjam dari terekam_ms, jadi selisihnya 0
        # palsu kalau ikut dijumlah.
        if ada_end:
            L['durasi_ditinggal_ms'] += max(0, total_ms - terekam_ms)
        else:
            L['sesi_tanpa_end'] += 1
        L['jumlah_slide_dilihat'] += slide
        L['jumlah_interaksi'] += inter
        L['kuis_dijawab'] += kuis_dijawab
        L['kuis_benar'] += kuis_benar
        L['kuis_gagal'] += kuis_gagal
        L['peringatan_baca_cepat'] += peringatan_baca_cepat
        L['peringatan_diabaikan'] += peringatan_diabaikan
        for d in peringatan_detail_sesi:
            L['peringatan_detail'].append({**d, 'modul': slug})
        L['kc_dijawab'] += kc_dijawab
        L['kc_benar'] += kc_benar
        if mulai < L['pertama']:
            L['pertama'] = mulai
        if mulai > L['terakhir']:
            L['terakhir'] = mulai

    out = []
    for L in learners.values():
        # Nilai per modul, dari nilai TERBAIK tiap kuis section di dalamnya.
        # Section tanpa kuis gak ikut menghitung: memasukkannya sebagai 0
        # bakal menghukum modul yang memang cuma punya kuis di sebagian
        # section, dan memasukkannya sebagai 100 bakal mengarang nilai.
        kuis_per_modul = {}
        for (slug, _sec), k in L.pop('_kuis').items():
            kuis_per_modul.setdefault(slug, []).append(k)
        for slug, daftar in kuis_per_modul.items():
            m = L['modul'].get(slug)
            if m is None:
                continue
            rincian = []
            for k in sorted(daftar, key=lambda x: x['section']):
                persen = round(k['skor_terbaik'] / k['total'] * 100) if k['total'] else 0
                rincian.append({
                    'section': k['section'],
                    'skor': k['skor_terbaik'],
                    'total': k['total'],
                    'persen': persen,
                    'percobaan': k['percobaan'],
                    'maks_percobaan': k['maks_percobaan'],
                    'min_lulus': k['min_lulus'],
                    'mode': k.get('mode') or 'gerbang',
                    'lulus': persen >= k['min_lulus'],
                })
            m['kuis'] = rincian
            # Nilai modul = rata-rata persen terbaik seluruh kuisnya. Bukan
            # (total benar / total soal): section dengan 20 soal bakal
            # menenggelamkan section dengan 5 soal, padahal dua-duanya satu
            # gerbang kelulusan yang setara.
            # Section mode GERBANG tidak ikut menghitung nilai modul. Yang
            # lolos gerbang pasti 100, jadi memasukkannya bikin nilai terlihat
            # tinggi padahal cuma tanda "sudah lewat" - dan satu section
            # bernilai yang jelek jadi tertutupi rata-rata gerbang di
            # sekitarnya. Definisinya sengaja sama persis dengan modulNilai()
            # di shell-template.html, supaya angka di rapor LMS dan angka di
            # rekap penyusun gak pernah beda.
            bernilai = [r for r in rincian if r['mode'] != 'gerbang']
            # None = modul ini semua kuisnya gerbang, jadi memang tidak punya
            # nilai untuk ditampilkan. Bukan 0 - itu bakal terbaca sebagai gagal.
            m['nilai'] = round(sum(r['persen'] for r in bernilai) / len(bernilai)) if bernilai else None
            m['lulus'] = all(r['lulus'] for r in rincian)
            m['percobaan_maks_terpakai'] = max(r['percobaan'] for r in rincian)
        L['jumlah_modul'] = len(L['modul'])
        L['modul_slugs'] = sorted(L['modul'].keys())
        L['jumlah_slide_unik'] = len(L.pop('_slide_unik'))
        # Jumlah slide KONTEN di seluruh modul yang pernah dia buka (dijumlah
        # sekali per modul, bukan per sesi). None kalau SEMUA modulnya
        # di-export sebelum fitur ini ada - jangan ditampilkan sebagai 0.
        totals = [m['total_slide'] for m in L['modul'].values() if m['total_slide'] is not None]
        L['total_slide_program'] = sum(totals) if totals else None
        video_totals = [m['total_video'] for m in L['modul'].values() if m['total_video'] is not None]
        L['total_video_program'] = sum(video_totals) if video_totals else None
        art_totals = [m['total_articulate'] for m in L['modul'].values() if m['total_articulate'] is not None]
        L['total_articulate_program'] = sum(art_totals) if art_totals else None
        L['articulate_selesai'] = len(L.pop('_articulate_selesai'))
        art_rekam, art_ms, art_klik, art_objek = L.pop('_art_rekam'), L.pop('_art_ms'), L.pop('_art_klik'), L.pop('_art_objek')
        art_total = L.pop('_art_total_objek')
        L['articulate_aktif_menit'] = round(art_ms / 60000, 1) if art_rekam else None
        L['articulate_klik'] = art_klik if art_rekam else None
        L['articulate_klik_unik'] = len(art_objek) if art_rekam else None
        # Penyebut lintas modul cuma sah kalau SEMUA modulnya diketahui -
        # sebagian saja bikin x/y menyesatkan (y kekecilan).
        L['articulate_total_objek'] = (sum(art_total.values())
                                       if art_rekam and art_total and None not in art_total.values() else None)
        L['catatan'] = len([n for n in L.pop('_catatan').values() if not n.get('deleted')])
        video_max = L.pop('_video_max')
        video_slide = L.pop('_video_slide')
        video_rate = L.pop('_video_rate')
        video_skip = L.pop('_video_skip')
        L['video_dimulai'] = len(video_max)
        L['video_rata_persen'] = round(sum(video_max.values()) / len(video_max)) if video_max else None
        # Sama seperti summarize_sessions, tapi ditag nama modul karena satu
        # peserta bisa punya video di beberapa modul. Diurutkan dari yang
        # paling rendah duluan.
        L['video_detail'] = sorted(
            [{'modul': slug, 'slide': video_slide.get((slug, b)), 'persen': p,
              'rate': video_rate.get((slug, b)), 'skip': (slug, b) in video_skip}
             for (slug, b), p in video_max.items()],
            key=lambda d: d['persen'])
        L['durasi_menit'] = round(L['durasi_total_ms'] / 60000, 1)
        L['durasi_tatap_layar_menit'] = round(L['durasi_terekam_ms'] / 60000, 1)
        # None kalau SEMUA sesi peserta ini gak pernah ngirim session_end -
        # gak ada satu pun angka ditinggal yang bisa dipercaya buat
        # dijumlah. Kalau cuma SEBAGIAN, tetap ditampilkan (parsial lebih
        # berguna daripada disembunyikan) tapi ditandai lewat
        # sesi_tanpa_end > 0 biar Command Center bisa kasih tau "sebagian
        # sesi gak keitung" alih-alih diam-diam kurang lengkap.
        sesi_lengkap = L['jumlah_sesi'] - L['sesi_tanpa_end']
        L['durasi_ditinggal_menit'] = (
            round(L['durasi_ditinggal_ms'] / 60000, 1) if sesi_lengkap > 0 else None
        )
        # Lintas sesi: ambil sesi dengan skor TERTINGGI (satu sesi yang
        # dikerjakan program sudah cukup buat dicek), alasannya digabung tanpa
        # duplikat. Ditambah berapa sesi yang ditandai dari yang punya data.
        pola = L.pop('_pola')
        if pola:
            alasan = []
            for x in sorted(pola, key=lambda x: -x['skor']):
                for a in x['alasan']:
                    if a not in alasan:
                        alasan.append(a)
            skor = max(x['skor'] for x in pola)
            L['pola_tidak_lazim'] = {
                'skor': skor, 'alasan': alasan, 'ditandai': skor >= POLA_AMBANG,
                'sesi_ditandai': sum(1 for x in pola if x['ditandai']),
                'sesi_dinilai': len(pola),
            }
        else:
            L['pola_tidak_lazim'] = None
        L['nama'] = L['nama_varian'][0] if L['nama_varian'] else None
        # Ditandai supaya penganalisis curiga duluan, bukan ketipu diam-diam:
        # satu NIP dengan nama yang beda jauh biasanya berarti NIP salah ketik
        # atau dipakai dua orang.
        L['nama_bervariasi'] = len(L['nama_varian']) > 1
        out.append(L)
    out.sort(key=lambda x: (-x['jumlah_modul'], -x['durasi_total_ms']))
    return out


# ---------------------------------------------------------------------------
# Rekap pribadi peserta ("Ringkasan Belajarmu")
#
# BEDA TOTAL dari summarize_sessions/summarize_learners di atas: yang itu buat
# TIM (semua peserta, dikunci password). Yang ini buat PESERTA ITU SENDIRI,
# dipanggil dari dalam modul yang lagi dia buka, dan CUMA boleh balikin baris
# milik NIP yang diminta - jangan pernah ditambahi kebocoran ke peserta lain.
#
# Ambang "jelek" di bawah ini SUDAH DISEPAKATI user, jangan diubah diam-diam:
#   slide kelewat cepat  -> ada minimal 1
#   ditinggal            -> > 10 menit (sama persis ambang ⚠ Command Center)
#   video                -> ada yang gak diklik SAMA SEKALI, atau rata-rata <50%
#   knowledge check      -> benar < 50% DARI PERCOBAAN PERTAMA
#   kuis                 -> section terparah gagal >= 2 kali
#   interaktif           -> < 50% menu yang tersedia pernah diklik
#
# Tiap sinyal TRI-STATE: 'jelek' / 'bagus' / None (= n/a, modulnya emang gak
# punya elemen itu). n/a WAJIB dibedakan dari 'jelek' - kalau modul tanpa video
# dihitung "jelek", semua peserta di modul itu kena vonis gara-gara sesuatu
# yang gak pernah ada.
DITINGGAL_JELEK_MENIT = 10
VIDEO_JELEK_PERSEN = 50
KC_JELEK_PERSEN = 50
KUIS_JELEK_GAGAL = 2
INTERAKTIF_JELEK_PERSEN = 50

# idx 0 pada tabs & diagram alur TAMPIL DULUAN tanpa diklik - jadi dia bukan
# "menu tersembunyi yang harus digali". Dikecualikan di dua sisi sekaligus
# (penyebut di generator.py, dan penghitungan unik di sini) supaya rasionya
# jujur; kalau cuma dikecualikan sebelah, peserta bisa dapat 5/4.
_IDX0_DEFAULT_VISIBLE = ('tabs', 'flow')


def _interaksi_key(payload):
    """Kunci unik satu elemen interaktif, atau None kalau elemen itu memang
    tampil duluan tanpa perlu diklik (idx 0 tabs/flow)."""
    jenis = payload.get('jenis')
    idx = payload.get('idx')
    if jenis in _IDX0_DEFAULT_VISIBLE and (idx == 0 or idx is None):
        return None
    return (jenis, payload.get('id'), idx)


# ---------------------------------------------------------------------------
# NILAI AKTIVITAS (0-100) - satu angka per peserta per modul.
#
# Dipakai di DUA tempat dengan rumus yang sama persis: jendela "Ringkasan
# Belajarmu" milik peserta (recap_for_learner) dan tarikan Command Center.
# Sengaja dihitung di SERVER, bukan di modul: (1) angka peserta dan angka di
# kertas kerja penyelenggara dijamin sama, (2) semua sesi & perangkat peserta
# ikut terhitung, (3) rumusnya bisa disetel ulang tanpa export ulang modul.
#
# Prinsip yang disepakati (2026-12-21):
# - Komponen cuma dihitung kalau panelnya ADA di modul itu; bobot komponen
#   yang tidak ada dibagi ulang otomatis ke yang ada (jumlahnya tetap 100).
# - Yang dinilai "cukup atau tidak", BUKAN "makin lama makin tinggi".
# - Articulate "tuntas" (100) = SEMUA objek dicoba DAN paketnya selesai.
# - Video: yang dinilai tontonan PERTAMA. Tontonan ulang cuma menambah.
# - Pengurang: memaksa lanjut padahal diperingatkan, dan teguran AI.
# - Tanda AI bukan sekadar pengurang: peserta ditandai "perlu ditinjau"
#   (hanya untuk penyelenggara, tidak pernah ditampilkan ke peserta).
# ---------------------------------------------------------------------------

# Bobot bawaan per jenis panel. Penyusun boleh menimpa per modul di TEMPA
# (module.bobotAktivitas) - nilainya ikut terkirim di session_start.
BOBOT_BAWAAN = {
    'halaman': 20,
    'interaktif': 15,
    'video': 25,
    'articulate': 25,
    'latihan': 10,
    'refleksi': 15,
    'html': 30,
}
LABEL_KOMPONEN = {
    'halaman': 'Membaca halaman',
    'interaktif': 'Menu interaktif',
    'video': 'Menonton video',
    'articulate': 'Konten Articulate',
    'latihan': 'Latihan singkat',
    'refleksi': 'Refleksi',
    'html': 'Konten HTML interaktif',
}
NILAI_BONUS_CATATAN = 5          # ikut menulis catatan bersama (co-creation)
NILAI_POTONG_YAKIN = 5           # per kali memaksa lanjut padahal diperingatkan
NILAI_POTONG_YAKIN_MAKS = 15
NILAI_POTONG_TEGURAN = {1: 10, 2: 20}   # teguran ke-3 dst: 30
NILAI_POTONG_TEGURAN_MAKS = 30


def _detik(mmss):
    """'1:20' -> 80. Masukan rusak -> None."""
    try:
        m, s = str(mmss).split(':')
        return int(m) * 60 + int(s)
    except (ValueError, TypeError):
        return None


def _detik_dilompati(lompat):
    """['1:20-3:05', ...] -> total detik yang dilompati."""
    total = 0
    for x in lompat or []:
        a, _, b = str(x).partition('-')
        da, db = _detik(a), _detik(b)
        if da is not None and db is not None and db > da:
            total += db - da
    return total


def _skor_video(v):
    """Skor 0-100 satu video dari rangkuman tontonannya."""
    cakupan = (v['persen'] or 0) / 100
    if v['dur']:
        cakupan -= _detik_dilompati(v['lompat']) / v['dur']
    cakupan = max(0.0, min(1.0, cakupan))
    rate = v['rate'] or 1
    faktor = 0.7 if rate >= 1.75 else (0.85 if rate > 1.25 else 1.0)
    skor = cakupan * 100 * faktor
    if v['ulang']:
        skor += 10   # ditonton ulang sesudah selesai = tanda positif
    return min(100.0, skor)


def _bobot_efektif(bobot):
    """Gabungkan bobot kiriman modul dengan bawaan; abaikan isian rusak."""
    hasil = dict(BOBOT_BAWAAN)
    for k, v in (bobot or {}).items():
        if k in hasil and isinstance(v, (int, float)) and 0 <= v <= 100:
            hasil[k] = v
    return hasil


def nilai_aktivitas(rows):
    """rows = SEMUA baris satu peserta di satu modul (lintas sesi).

    Balikan: {nilai, komponen:[{kunci,label,bobot,skor}], bonus, pengurang:[...],
    perlu_ditinjau, alasan_tinjau:[...]} - atau None kalau belum ada data.
    """
    if not rows:
        return None
    cfg = {}
    for r in rows:
        if r['event_type'] == 'session_start':
            cfg = r.get('payload') or {}   # sesi terbaru menang (urut created_at)

    slide_ms, slide_min = {}, {}
    interaksi = set()
    video = {}
    art_selesai, art_objek, art_ms = set(), {}, {}
    kc_blok = set()
    html_objek, html_total, html_selesai = {}, {}, set()
    html_tampil, html_lihat, html_wajar = {}, {}, {}
    refl = {}           # blok -> {'tempel': rasio, 'kata': [jumlah kata isian]}
    ada_catatan = False
    yakin = 0
    pola_sesi, tegur_sesi = {}, {}

    for r in rows:
        p = r.get('payload') or {}
        t = r['event_type']
        sid = r.get('session_id')
        if t == 'slide_view' and p.get('kind') == 'slide' and p.get('num') is not None:
            n = p['num']
            slide_ms[n] = slide_ms.get(n, 0) + (p.get('ms') or 0)
            if p.get('min') is not None:
                slide_min[n] = p['min']
        elif t == 'interaction':
            k = _interaksi_key(p)
            if k:
                interaksi.add(k)
        elif t == 'video_progress' and p.get('block'):
            v = video.setdefault(p['block'], {'persen': 0, 'dur': None, 'rate': None,
                                              'lompat_sesi': {}, 'ulang_sesi': {}})
            v['persen'] = max(v['persen'], p.get('persen') or 0)
            if p.get('dur'):
                v['dur'] = p['dur']
            if p.get('rate') and p['rate'] > (v['rate'] or 0):
                v['rate'] = p['rate']
            if p.get('lompat') and len(p['lompat']) > len(v['lompat_sesi'].get(sid, [])):
                v['lompat_sesi'][sid] = p['lompat']
            if p.get('ulang'):
                v['ulang_sesi'][sid] = max(v['ulang_sesi'].get(sid, 0), p['ulang'])
        elif t == 'articulate_selesai' and p.get('blok'):
            art_selesai.add(p['blok'])
        elif t == 'articulate_aktif' and p.get('blok'):
            art_objek.setdefault(p['blok'], set()).update(p.get('objek') or [])
            art_ms[p['blok']] = art_ms.get(p['blok'], 0) + (p.get('ms') or 0)
        elif t == 'kc_answer' and p.get('block'):
            kc_blok.add(p['block'])
        elif t == 'html_aktif' and p.get('blok'):
            hb = p['blok']
            html_tampil[hb] = html_tampil.get(hb, 0) + (p.get('ms') or 0)
            html_lihat[hb] = max(html_lihat.get(hb, 0), p.get('lihat') or 0)
            html_wajar[hb] = max(html_wajar.get(hb, 0), p.get('wajar') or 0)
            html_objek.setdefault(p['blok'], set()).update(p.get('objek') or [])
            if p.get('total'):
                html_total[p['blok']] = max(html_total.get(p['blok'], 0), p['total'])
        elif t == 'html_selesai' and p.get('blok'):
            html_selesai.add(p['blok'])
        elif t == 'reflection_answer' and p.get('block'):
            d = refl.setdefault(p['block'], {'tempel': 0, 'kata': [], 'kirim': False})
            if p.get('tipe') == 'isian' or p.get('lainnya'):
                teks = p.get('teks') or p.get('lainnya') or ''
                d['kata'].append(len(str(teks).split()))
        elif t == REFLEKSI_EVENT and p.get('block'):
            d = refl.setdefault(p['block'], {'tempel': 0, 'kata': [], 'kirim': False})
            d['kirim'] = True
            d['tempel'] = max(d['tempel'], p.get('tempel') or 0)
        elif t == COCREATION_EVENT:
            ada_catatan = True
        elif t == 'reading_warning' and p.get('choice') == 'yakin':
            yakin += 1
        elif t == 'pola_interaksi':
            pola_sesi[sid] = _pola_terbaru(pola_sesi.get(sid), p)
        elif t in ('teguran_ai', 'teguran_ai_respon'):
            _tegur_catat(tegur_sesi.setdefault(sid, {}), t, p)

    skor = {}
    # -- halaman: slide yang dibaca "cukup" (>= separuh waktu baca wajar) --
    total_slide = cfg.get('total_slide') or 0
    if total_slide:
        def cukup(n):
            mn = slide_min.get(n)
            return slide_ms[n] >= (mn * 0.5 if mn else 1000)
        skor['halaman'] = min(1.0, sum(1 for n in slide_ms if cukup(n)) / total_slide) * 100
    # -- menu interaktif yang dibuka --
    total_int = cfg.get('total_interaktif') or 0
    if total_int:
        skor['interaktif'] = min(1.0, len(interaksi) / total_int) * 100
    # -- video: rata-rata semua video modul (yang tak diputar = 0) --
    total_video = cfg.get('total_video') or 0
    if total_video:
        jumlah = 0
        for v in video.values():
            jumlah += _skor_video({
                'persen': v['persen'], 'dur': v['dur'], 'rate': v['rate'],
                'lompat': [x for l in v['lompat_sesi'].values() for x in l],
                'ulang': sum(v['ulang_sesi'].values()),
            })
        skor['video'] = min(100.0, jumlah / total_video)
    # -- Articulate: 90 x objek dicoba + 10 kalau selesai; tanpa daftar objek
    #    (Rise / gagal dibaca): selesai = 100, sempat aktif >= 1 menit = 40 --
    total_art = cfg.get('total_articulate') or 0
    if total_art:
        per_blok = cfg.get('art_objek_blok') or {}
        blok_semua = set(per_blok) | art_selesai | set(art_objek) | set(art_ms)
        jumlah = 0
        for b in blok_semua:
            n_obj = per_blok.get(b)
            if n_obj:
                jumlah += 90 * min(1.0, len(art_objek.get(b, ())) / n_obj) + (10 if b in art_selesai else 0)
            else:
                jumlah += 100 if b in art_selesai else (40 if art_ms.get(b, 0) >= 60000 else 0)
        skor['articulate'] = min(100.0, jumlah / total_art)
    # -- latihan singkat: dijawab atau tidak (bukan benar-salahnya) --
    total_kc = cfg.get('total_kc') or 0
    if total_kc:
        skor['latihan'] = min(1.0, len(kc_blok) / total_kc) * 100
    # -- Konten HTML interaktif (bobot bawaan terbesar: HTML bebas biasanya
    #    memuat substansi materi). SEMUA blok dinilai, termasuk yang cuma
    #    tampilan. Per blok:
    #    BACA  = min(1, waktu tampil / syarat) x bagian terjauh yang digulir.
    #            Waktu tampil = terlihat di layar, tab aktif, tidak diam > 4 mnt.
    #            Syarat = separuh waktu baca wajar (238 kata/menit, patokan
    #            yang sama dengan slide), paling sedikit 5 detik.
    #    COBA  = 1 kalau HTML-nya melapor selesai (TEMPA.selesai); kalau tidak,
    #            porsi tombol/isian yang dicoba. Tidak ada untuk HTML tanpa elemen.
    #    Skor blok = 100 x BACA (tanpa elemen) atau 100 x (BACA + COBA) / 2.
    #    Penyebut elemen: hitungan DOM terbesar, cadangannya hitungan kode. --
    html_blok = cfg.get('html_blok') or {}
    if html_blok:
        jumlah = 0
        for hb, info in html_blok.items():
            if not isinstance(info, dict):          # bentuk awal {id: n}
                info = {'e': info, 'w': 0}
            wajar = max(info.get('w') or 0, html_wajar.get(hb, 0))
            syarat = max(5000, wajar / 2)
            baca = min(1.0, html_tampil.get(hb, 0) / syarat) * (html_lihat.get(hb, 0) / 100)
            n = html_total.get(hb) or info.get('e')
            if hb in html_selesai:
                coba = 1.0
            elif n:
                coba = min(1.0, len(html_objek.get(hb, ())) / n)
            elif info.get('e') is None and hb not in html_total:
                coba = 0.0                          # ber-script, belum pernah dibuka
            else:
                coba = None
            jumlah += 100 * (baca if coba is None else (baca + coba) / 2)
        skor['html'] = min(100.0, jumlah / len(html_blok))
    # -- refleksi: terkirim = 100; sebagian besar ditempel = 50; isian
    #    rata-rata < 5 kata = dikali 0,6 --
    total_refl = cfg.get('total_refleksi') or 0
    if total_refl:
        jumlah = 0
        for d in refl.values():
            if not d['kirim']:
                continue
            s = 50 if d['tempel'] >= 0.5 else 100
            if d['kata'] and sum(d['kata']) / len(d['kata']) < 5:
                s *= 0.6
            jumlah += s
        skor['refleksi'] = min(100.0, jumlah / total_refl)

    bobot = _bobot_efektif(cfg.get('bobot'))
    ada = [k for k in BOBOT_BAWAAN if k in skor and bobot[k] > 0]
    total_bobot = sum(bobot[k] for k in ada)
    komponen = [{
        'kunci': k, 'label': LABEL_KOMPONEN[k],
        'bobot': round(bobot[k] * 100 / total_bobot, 1) if total_bobot else 0,
        'skor': round(skor[k]),
    } for k in ada]
    dasar = sum(bobot[k] * skor[k] for k in ada) / total_bobot if total_bobot else 0

    bonus = NILAI_BONUS_CATATAN if ada_catatan else 0
    pengurang = []
    if yakin:
        pengurang.append({'alasan': f'Memaksa lanjut padahal diingatkan ({yakin} kali)',
                          'poin': min(NILAI_POTONG_YAKIN_MAKS, yakin * NILAI_POTONG_YAKIN)})
    teguran = max([tg.get('n', 0) for tg in tegur_sesi.values()] or [0])
    if teguran:
        pengurang.append({'alasan': f'Ditegur karena terindikasi AI ({teguran} kali)',
                          'poin': NILAI_POTONG_TEGURAN.get(teguran, NILAI_POTONG_TEGURAN_MAKS)})

    alasan_tinjau = []
    for sid in set(pola_sesi) | set(tegur_sesi):
        n = _nilai_pola(pola_sesi.get(sid), tegur_sesi.get(sid))
        if n and n['ditandai']:
            for a in n['alasan']:
                if a not in alasan_tinjau:
                    alasan_tinjau.append(a)

    nilai = dasar + bonus - sum(x['poin'] for x in pengurang)
    return {
        'nilai': int(round(max(0, min(100, nilai)))),
        'komponen': komponen,
        'bonus': bonus,
        'pengurang': pengurang,
        'perlu_ditinjau': bool(alasan_tinjau),
        'alasan_tinjau': alasan_tinjau,
    }


def nilai_semua_peserta(module_slug=None):
    """Tarikan Nilai Aktivitas buat Command Center: satu baris per peserta
    per modul. Lima kolom inti (nama, nip, modul, nilai_aktivitas,
    perlu_ditinjau) siap ditempel ke Excel; sisanya rincian buat menjawab
    "kenapa angkanya segini" tanpa membuka data mentah.

    Dikelompokkan per (NIP, slug, judul modul) - judul ikut jadi kunci karena
    satu slug bisa dipakai dua modul berbeda (lihat _judul_per_slug). NIP
    diambil per SESI, karena tidak semua baris membawa learner_id.
    """
    _, judul_sesi = _judul_per_slug()
    by_session = {}
    for r in _tanpa_uji_iter(iter_rows(
            module_slug=module_slug,
            columns='module_slug,session_id,learner_id,learner_name,event_type,payload,created_at')):
        by_session.setdefault(r['session_id'], []).append(r)

    grup = {}
    for sid, rows in by_session.items():
        nip = next((r['learner_id'] for r in rows if r.get('learner_id')), None)
        if not nip:
            continue   # tanpa NIP tidak bisa dicocokkan dengan nilai kuis di Excel
        nama = next((r['learner_name'] for r in reversed(rows) if r.get('learner_name')), '')
        kunci = (nip, rows[0]['module_slug'], judul_sesi.get(sid) or '')
        g = grup.setdefault(kunci, {'nama': '', 'rows': []})
        if nama:
            g['nama'] = nama
        g['rows'].extend(rows)

    hasil = []
    for (nip, slug, judul), g in grup.items():
        rows = sorted(g['rows'], key=lambda r: r.get('created_at') or '')
        n = nilai_aktivitas(rows)
        if not n:
            continue
        hasil.append({
            'nama': g['nama'], 'nip': nip,
            'modul': judul or slug, 'slug': slug,
            'nilai_aktivitas': n['nilai'],
            'perlu_ditinjau': 'YA' if n['perlu_ditinjau'] else '',
            'rincian_komponen': '; '.join(
                f"{k['label']} {k['skor']} (bobot {k['bobot']}%)" for k in n['komponen']),
            'bonus': n['bonus'] or '',
            'pengurang': '; '.join(f"-{x['poin']} {x['alasan']}" for x in n['pengurang']),
            'alasan_ditinjau': '; '.join(n['alasan_tinjau']),
        })
    hasil.sort(key=lambda r: ((r['nama'] or 'zzz').lower(), str(r['nip']), r['modul']))
    return hasil


def recap_for_learner(module_slug, learner_id, live_session_id=None, live_total_ms=None):
    """Rekap satu peserta di satu modul + pembanding rata-rata kelas.

    Balikan sengaja berisi ANGKA MENTAH + status tiap sinyal, bukan kalimat
    jadi - narasinya disusun di sisi modul (shell-template.html) supaya bisa
    diubah tanpa deploy ulang backend.

    `live_*` itu sesi yang LAGI BERJALAN waktu peserta buka rekapnya. Wajib
    ada, kalau enggak sinyal "ditinggal" gak akan pernah nyala di popup ini:
    ditinggal = total waktu sesi - waktu yang beneran ketatap, dan "total
    waktu sesi" cuma dikirim di `session_end` - yang justru belum kejadian
    persis pada saat peserta lagi ngeliat rekapnya. Modul yang tau angka itu
    sekarang, jadi dia yang nyetorin.
    """
    rows = _tanpa_uji(fetch_rows(module_slug=module_slug, learner_id=learner_id))

    nama = None
    total_slide = None
    total_video = None
    total_interaktif = None
    slide_titles = {}
    section_titles = {}
    terekam_ms = 0
    # Ditinggal dihitung PER SESI, bukan dari satu angka gabungan. Peserta yang
    # ngulang modul punya beberapa sesi; kalau waktu tatap dijumlah lintas sesi
    # tapi totalnya cuma diambil dari satu sesi, selisihnya jadi ngawur (bisa
    # minus lalu ke-clamp jadi 0 = "gak pernah ditinggal" palsu).
    sesi_terekam_ms = {}
    sesi_total_ms = {}
    slide_unik = set()
    video_max = {}
    video_slide = {}
    peringatan_detail = []
    kuis_gagal_per_section = {}
    interaksi_unik = set()
    # (block, soal) -> benar?  HANYA percobaan PERTAMA yang disimpan. Baris
    # datang urut created_at.asc, jadi kemunculan pertama = percobaan pertama.
    # Ini krusial: mode perOption ngasih peserta ngulang SAMPAI benar, jadi
    # kalau dipukul rata semua percobaan, hampir semua orang keliatan 100%.
    kc_pertama = {}
    refleksi_blok = set()

    for r in rows:
        if r.get('learner_name'):
            nama = r['learner_name']
        p = r.get('payload') or {}
        t = r['event_type']
        if t == 'session_start':
            total_slide = p.get('total_slide', total_slide)
            total_video = p.get('total_video', total_video)
            total_interaktif = p.get('total_interaktif', total_interaktif)
            if p.get('slide_titles'):
                slide_titles = p['slide_titles']
            if p.get('section_titles'):
                section_titles = p['section_titles']
        elif t == 'slide_view':
            ms = p.get('ms') or 0
            terekam_ms += ms
            sesi_terekam_ms[r.get('session_id')] = sesi_terekam_ms.get(r.get('session_id'), 0) + ms
            if p.get('kind') == 'slide' and p.get('num') is not None:
                slide_unik.add(p['num'])
        elif t == 'session_end':
            sid = r.get('session_id')
            sesi_total_ms[sid] = max(sesi_total_ms.get(sid, 0), p.get('total_ms') or 0)
        elif t == 'video_progress':
            block, persen = p.get('block'), p.get('persen')
            if block and persen is not None:
                if persen > video_max.get(block, 0):
                    video_max[block] = persen
                if p.get('slide') is not None:
                    video_slide[block] = p['slide']
        elif t == 'quiz_submit':
            if p.get('lulus') is False and p.get('section'):
                kuis_gagal_per_section[p['section']] = kuis_gagal_per_section.get(p['section'], 0) + 1
        elif t == 'reading_warning':
            peringatan_detail.append({
                'section': p.get('section'),
                'slides': p.get('slides') or [],
                'choice': p.get('choice'),
            })
        elif t == 'kc_answer':
            key = (p.get('block'), p.get('soal'))
            if key not in kc_pertama:
                kc_pertama[key] = bool(p.get('benar'))
        elif t == 'interaction':
            k = _interaksi_key(p)
            if k:
                interaksi_unik.add(k)
        elif t == REFLEKSI_EVENT and p.get('block'):
            refleksi_blok.add(p['block'])

    # Sesi yang lagi berjalan: totalnya belum pernah dikirim lewat session_end
    # (peserta masih di dalam modul), jadi diambil dari setoran modul. Kalau
    # sesi itu ternyata SUDAH punya session_end (peserta buka rekap, nutup
    # modul, lalu buka lagi), yang dari database menang - itu angka final.
    if live_session_id and live_total_ms and live_session_id not in sesi_total_ms:
        sesi_total_ms[live_session_id] = live_total_ms

    # ---- ringkas tiap sinyal ----
    tatap_menit = round(terekam_ms / 60000, 1)
    # Cuma sesi yang totalnya diketahui yang ikut dihitung. Sesi yang tabnya
    # dibunuh paksa (gak pernah ngirim session_end) sengaja dilewatin, bukan
    # dianggap nol - lihat alasan yang sama di summarize_sessions.
    ditinggal_ms = sum(
        max(0, tot - sesi_terekam_ms.get(sid, 0)) for sid, tot in sesi_total_ms.items()
    )
    ditinggal_menit = round(ditinggal_ms / 60000, 1) if sesi_total_ms else None

    # Slide kelewat cepat: nomor slide unik + judulnya, plus apakah peserta
    # sempat diperingatkan tapi tetap milih lanjut ke kuis.
    slide_rushed = []
    seen_rushed = set()
    for d in peringatan_detail:
        for num in d['slides']:
            if num in seen_rushed:
                continue
            seen_rushed.add(num)
            slide_rushed.append({'num': num, 'judul': slide_titles.get(str(num)) or ''})
    peringatan_diabaikan = sum(1 for d in peringatan_detail if d.get('choice') == 'yakin')

    video_dimulai = len(video_max)
    video_rata = round(sum(video_max.values()) / video_dimulai) if video_dimulai else None
    video_detail = sorted(
        [{'slide': video_slide.get(b), 'persen': p} for b, p in video_max.items()],
        key=lambda d: d['persen'])

    kc_total = len(kc_pertama)
    kc_benar = sum(1 for v in kc_pertama.values() if v)

    kuis_section_terparah = None
    if kuis_gagal_per_section:
        sid, gagal = max(kuis_gagal_per_section.items(), key=lambda kv: kv[1])
        kuis_section_terparah = {'section': sid, 'judul': section_titles.get(sid) or '', 'gagal': gagal}

    interaktif_diklik = len(interaksi_unik)

    # ---- status tiap sinyal (None = n/a, modulnya gak punya elemen ini) ----
    def _st(kondisi_jelek, ada_datanya=True):
        if not ada_datanya:
            return None
        return 'jelek' if kondisi_jelek else 'bagus'

    sinyal = {
        # n/a kalau modulnya gak punya kuis sama sekali - tanpa kuis, gerbang
        # peringatan baca-cepat memang gak pernah ketrigger, jadi "nol
        # peringatan" di situ bukan bukti peserta membaca dengan benar.
        'slide_cepat': _st(len(slide_rushed) > 0, bool(section_titles)),
        'ditinggal': _st((ditinggal_menit or 0) > DITINGGAL_JELEK_MENIT, ditinggal_menit is not None),
        'video': _st(
            (total_video or 0) > video_dimulai or (video_rata or 0) < VIDEO_JELEK_PERSEN,
            bool(total_video)),
        'kc': _st(kc_benar * 100 < kc_total * KC_JELEK_PERSEN, kc_total > 0),
        'kuis': _st(
            bool(kuis_section_terparah) and kuis_section_terparah['gagal'] >= KUIS_JELEK_GAGAL,
            bool(section_titles)),
        'interaktif': _st(
            interaktif_diklik * 100 < (total_interaktif or 0) * INTERAKTIF_JELEK_PERSEN,
            bool(total_interaktif)),
    }
    jumlah_jelek = sum(1 for v in sinyal.values() if v == 'jelek')
    cabang = 'kurang' if jumlah_jelek >= 3 else ('menengah' if jumlah_jelek == 2 else 'rajin')

    return {
        'ada_data': bool(rows),
        'nama': nama,
        'learner_id': learner_id,
        'tatap_menit': tatap_menit,
        'ditinggal_menit': ditinggal_menit,
        'slide_unik': len(slide_unik),
        'total_slide': total_slide,
        'slide_rushed': slide_rushed,
        'peringatan_diabaikan': peringatan_diabaikan,
        'video_dimulai': video_dimulai,
        'total_video': total_video,
        'video_rata_persen': video_rata,
        'video_detail': video_detail,
        'kc_benar': kc_benar,
        'kc_total': kc_total,
        'kuis_terparah': kuis_section_terparah,
        'interaktif_diklik': interaktif_diklik,
        'total_interaktif': total_interaktif,
        # Bukan sinyal belajar (gak ikut menentukan cabang) - cuma pengingat.
        'refleksi_terkirim': len(refleksi_blok),
        'sinyal': sinyal,
        'jumlah_jelek': jumlah_jelek,
        'cabang': cabang,
        'rata_kelas_tatap_menit': _rata_kelas_tatap_menit(module_slug, exclude_learner_id=learner_id),
        # Nilai Aktivitas TANPA tanda "perlu ditinjau" - tanda itu hanya untuk
        # penyelenggara (Command Center), tidak pernah dikirim ke peserta.
        'nilai_aktivitas': _nilai_untuk_peserta(nilai_aktivitas(rows)),
    }


def _nilai_untuk_peserta(n):
    if not n:
        return None
    return {k: v for k, v in n.items() if k in ('nilai', 'komponen', 'bonus', 'pengurang')}


def _rata_kelas_tatap_menit(module_slug, exclude_learner_id=None):
    """Rata-rata tatap layar peserta LAIN di modul ini, buat pembanding di
    rekap pribadi. None kalau belum ada peserta LAIN yang cukup buat
    dibandingkan - satu orang gak bisa jadi 'rata-rata kelas', dan diri
    sendiri bukan pembanding buat diri sendiri.

    BUG yang sempat kejadian (ketemu 2026-07-26 pas verifikasi lewat replay
    event sungguhan, bukan angka karangan): sebelum ini `exclude_learner_id`
    gak ada sama sekali, jadi peserta yang buka rekapnya ikut kehitung di
    dalam "rata-rata peserta LAIN" miliknya sendiri - labelnya bilang "peserta
    lain" tapi angkanya diam-diam kecampur data dia sendiri.

    Cuma narik kolom seperlunya DAN cuma event_type slide_view (disaring di
    server lewat PostgREST, bukan dibuang belakangan di Python) - beda dari
    fetch_rows(learner_id=...) punya recap_for_learner yang otomatis kecil
    karena udah difilter ke satu NIP, query pembanding ini jalan buat SEMUA
    peserta modul, jadi paling gampang membengkak kalau gak disaring ketat
    dari awal. Tiap peserta yang buka rekapnya manggil ulang query ini.
    """
    rows = _tanpa_uji(fetch_rows(
        module_slug=module_slug, columns='learner_id,payload', event_type='slide_view'))
    per_learner = {}
    for r in rows:
        nip = r.get('learner_id')
        if not nip or nip == exclude_learner_id:
            continue
        per_learner[nip] = per_learner.get(nip, 0) + ((r.get('payload') or {}).get('ms') or 0)
    if len(per_learner) < 1:
        return None
    return round(sum(per_learner.values()) / len(per_learner) / 60000, 1)


# ---------------------------------------------------------------------------
# RINCIAN BUTIRAN HALUS: satu baris = satu slide, atau satu video.
#
# Kenapa terpisah dari summarize_* di atas: yang di atas semuanya AGREGAT -
# satu baris per sesi atau per peserta - dan itu memang yang dibutuhkan layar
# Command Center. Yang TIDAK bisa dijawab dari sana: "peserta A di modul X,
# tiap slidenya berapa lama". Datanya sebenarnya sudah lengkap sejak awal
# (tiap event slide_view bawa num/label/section/ms sendiri), cuma tidak pernah
# ada yang meratakannya jadi tabel. Sebelum ini jalan satu-satunya adalah
# mengunduh CSV mentah lalu mengurai sendiri kolom payload JSON-nya di Excel.
#
# Dua tabel dihasilkan dalam SATU kali baca tabel. Keduanya butuh tarikan yang
# sama persis, dan di fungsi serverless satu tarikan seluruh tabel itu bagian
# yang paling mahal - dua endpoint terpisah berarti membayarnya dua kali untuk
# data yang identik.
# ---------------------------------------------------------------------------

def _menit(ms):
    return round((ms or 0) / 60000, 2)


def _status_baca(ms, wajar):
    """Waktu tampil HTML bebas dibanding waktu baca wajarnya (238 kata/menit).
    Terlalu cepat < separuh wajar; Lama > 3x wajar (bisa ditinggal, bisa juga
    sedang mengerjakan kuis/simulasi di dalamnya - baca bersama klik & diam)."""
    if not wajar:
        return ''
    if ms < wajar / 2:
        return 'Terlalu cepat'
    if ms > wajar * 3:
        return 'Lama'
    return 'Wajar'


def rincian_per_slide_dan_video(module_slug=None):
    """Dua tabel rapi buat diekspor: per slide, dan per video.

    Kuncinya (NIP, modul, slide) - jadi kunjungan berulang ke slide yang sama
    MENJUMLAH, bukan jadi baris sendiri-sendiri. Itu yang bikin tabelnya
    terbaca sebagai "berapa lama orang ini di slide ini", bukan sebagai catatan
    kejadian yang masih harus dijumlah lagi oleh pembacanya.

    Yang sengaja TIDAK dihitung di sini: apakah sebuah slide "diklik-lewat
    terlalu cepat". Ambangnya (SLIDE_MIN_MS, dihitung dari jumlah kata tiap
    slide) cuma hidup di dalam berkas modulnya dan tidak pernah ikut terkirim
    ke sini - jadi angka apa pun yang dikarang server bakal beda dari yang
    dilihat peserta sendiri di rekapnya. Yang dilaporkan cuma fakta yang memang
    ada di data: slide yang pernah MASUK daftar peringatan baca-cepat (payload
    reading_warning), ditandai di kolom `ditandai_cepat`.
    """
    _, judul_sesi = _judul_per_slug()

    by_session = {}
    for r in _tanpa_uji_iter(iter_rows(
            module_slug=module_slug,
            columns='module_slug,session_id,learner_id,learner_name,event_type,payload')):
        if r['event_type'] not in ('slide_view', 'video_progress', 'reading_warning', 'session_start',
                                   'html_aktif', 'html_catat', 'html_selesai'):
            continue
        by_session.setdefault(r['session_id'], []).append(r)

    slide_acc = {}   # (nip, slug, judul, key)   -> agregat slide
    video_acc = {}   # (nip, slug, judul, block) -> agregat video
    html_acc = {}    # (nip, slug, judul, blok)  -> agregat HTML bebas
    # Slide yang pernah kena peringatan baca-cepat, per (nip, slug, judul).
    # Dikumpulkan terpisah karena peringatannya datang sebagai SATU baris
    # berisi daftar nomor slide, bukan satu baris per slide.
    ditandai = {}

    for sid, rows in by_session.items():
        nip = None
        nama = None
        for r in rows:
            if r.get('learner_id'):
                nip = r['learner_id']
            if r.get('learner_name'):
                nama = r['learner_name']
        nip = nip or '(tanpa identitas)'
        slug = rows[0]['module_slug']
        judul = judul_sesi.get(sid) or ''
        dasar = (nip, slug, judul)
        total_video_modul = None

        for r in rows:
            p = r.get('payload') or {}
            t = r['event_type']
            if t == 'session_start':
                if p.get('total_video') is not None:
                    total_video_modul = p['total_video']
            elif t == 'slide_view':
                key = p.get('key') or ('%s-%s' % (p.get('kind'), p.get('num')))
                a = slide_acc.setdefault(dasar + (key,), {
                    'nama': nama or '',
                    'jenis': p.get('kind'), 'section': p.get('section'),
                    'slide': p.get('num'), 'judul_slide': p.get('label') or '',
                    'kunjungan': 0, 'ms': 0, 'terlama': 0, 'sesi': set(),
                })
                ms = p.get('ms') or 0
                a['kunjungan'] += 1
                a['ms'] += ms
                a['terlama'] = max(a['terlama'], ms)
                a['sesi'].add(sid)
                # Nama & judul slide bisa baru terisi di sesi berikutnya
                # (peserta mengetik identitasnya belakangan, atau modulnya
                # di-export ulang dengan judul slide yang akhirnya diisi);
                # yang sudah ada tidak ditimpa jadi kosong.
                if nama and not a['nama']:
                    a['nama'] = nama
                if p.get('label') and not a['judul_slide']:
                    a['judul_slide'] = p['label']
            elif t == 'video_progress':
                block = p.get('block')
                if not block:
                    continue
                v = video_acc.setdefault(dasar + (block,), {
                    'nama': nama or '', 'slide': p.get('slide'),
                    'persen_terjauh': 0, 'kecepatan_maks': None, 'dilewat': False,
                    'total_video_modul': None,
                    'lompat': [], 'selesai': False, 'ulang': 0, 'dur': None,
                })
                persen = p.get('persen')
                if persen is not None and persen > v['persen_terjauh']:
                    v['persen_terjauh'] = persen
                if p.get('slide') is not None:
                    v['slide'] = p['slide']
                if p.get('rate') and p['rate'] > (v['kecepatan_maks'] or 0):
                    v['kecepatan_maks'] = p['rate']
                if p.get('skip'):
                    v['dilewat'] = True
                # Isian sejak 2026-12-21 (modul lama tidak mengirimnya, jadi
                # semuanya opsional). Nilainya kumulatif per sesi: daftar
                # lompat terpanjang dan ulang terbesar yang menang. Antar-sesi
                # ulang MENJUMLAH - tiap sesi menghitung tontonan ulangnya sendiri.
                if p.get('lompat') and len(p['lompat']) > len(v.setdefault('_lompat_sesi', {}).get(sid, [])):
                    v['_lompat_sesi'][sid] = list(p['lompat'])
                if p.get('selesai'):
                    v['selesai'] = True
                if p.get('ulang'):
                    u = v.setdefault('_ulang_sesi', {})
                    u[sid] = max(u.get(sid, 0), p['ulang'])
                if p.get('dur'):
                    v['dur'] = p['dur']
                if nama and not v['nama']:
                    v['nama'] = nama
            elif t in ('html_aktif', 'html_catat', 'html_selesai'):
                blok = p.get('blok')
                if not blok:
                    continue
                h = html_acc.setdefault(dasar + (blok,), {
                    'nama': nama or '', 'slide': None, 'ms': 0, 'klik': 0, 'objek': set(),
                    'total': 0, 'isian': {}, 'catatan': [], 'selesai': None, 'sesi': set(),
                    'lihat': 0, 'pindah': 0, 'diam': 0, 'kata': 0, 'wajar': 0,
                })
                h['sesi'].add(sid)
                if p.get('slide') is not None:
                    h['slide'] = p['slide']
                if nama and not h['nama']:
                    h['nama'] = nama
                if t == 'html_aktif':
                    h['ms'] += p.get('ms') or 0
                    h['klik'] += p.get('klik') or 0
                    h['lihat'] = max(h['lihat'], p.get('lihat') or 0)
                    h['pindah'] += p.get('pindah') or 0
                    h['diam'] += p.get('diam') or 0
                    h['kata'] = max(h['kata'], p.get('kata') or 0)
                    h['wajar'] = max(h['wajar'], p.get('wajar') or 0)
                    h['objek'].update(p.get('objek') or [])
                    h['total'] = max(h['total'], p.get('total') or 0)
                    h['isian'].update(p.get('isian') or {})   # isian terbaru menang
                elif t == 'html_catat':
                    h['catatan'].append('%s=%s' % (p.get('nama') or '', p.get('data') or ''))
                else:
                    h['selesai'] = p   # laporan selesai terakhir yang dipakai
            elif t == 'reading_warning':
                for num in (p.get('slides') or []):
                    ditandai.setdefault(dasar, set()).add(num)

        # Dipasang SESUDAH seluruh sesi dibaca: session_start-nya baris
        # pertama, tapi video_progress-nya baru menyusul di belakang, jadi
        # kalau dipasang di tempat kejadiannya, video yang datang belakangan
        # tidak kebagian angka totalnya.
        if total_video_modul is not None:
            for k, v in video_acc.items():
                if k[:3] == dasar:
                    v['total_video_modul'] = total_video_modul

    slide_rows = []
    for (nip, slug, judul, _key), a in slide_acc.items():
        tandai = ditandai.get((nip, slug, judul), set())
        slide_rows.append({
            'nip': nip, 'nama': a['nama'],
            'modul': slug, 'judul_modul': judul,
            'section': a['section'] or '', 'jenis': a['jenis'] or '',
            'slide': a['slide'] if a['slide'] is not None else '',
            'judul_slide': a['judul_slide'],
            'jumlah_sesi': len(a['sesi']),
            'kunjungan': a['kunjungan'],
            'total_menit': _menit(a['ms']),
            'rata_menit': _menit(a['ms'] / a['kunjungan']) if a['kunjungan'] else 0,
            'kunjungan_terlama_menit': _menit(a['terlama']),
            'ditandai_cepat': 'YA' if a['slide'] in tandai else '',
        })
    # Urutannya urutan BACA: satu peserta dulu sampai habis, modulnya berurut,
    # slidenya berurut. Tanpa ini barisnya ikut urutan hash dan pembacanya
    # harus menyortir sendiri tiap kali membuka berkasnya.
    slide_rows.sort(key=_urutan_baca)

    video_rows = []
    for (nip, slug, judul, block), v in video_acc.items():
        video_rows.append({
            'nip': nip, 'nama': v['nama'],
            'modul': slug, 'judul_modul': judul,
            'slide': v['slide'] if v['slide'] is not None else '',
            'blok': block,
            'persen_terjauh': v['persen_terjauh'],
            'dilewat': 'YA' if v['dilewat'] else '',
            'kecepatan_maks': v['kecepatan_maks'] or '',
            'total_video_di_modul': (v['total_video_modul']
                                     if v['total_video_modul'] is not None else ''),
            'durasi_video_menit': round(v['dur'] / 60, 1) if v['dur'] else '',
            'tontonan_pertama_utuh': ('YA' if v['selesai'] and not v['dilewat']
                                      else ('TIDAK' if v['selesai'] or v['persen_terjauh'] else '')),
            'ditonton_ulang': sum((v.get('_ulang_sesi') or {}).values()) or '',
            'titik_lompat': '; '.join(x for l in (v.get('_lompat_sesi') or {}).values() for x in l),
        })
    video_rows.sort(key=_urutan_baca)

    html_rows = []
    for (nip, slug, judul, blok), h in html_acc.items():
        sel = h['selesai']
        skor = ''
        if sel is not None and sel.get('skor') is not None:
            skor = sel['skor'] if sel.get('maks') in (None, '') else '%s/%s' % (sel['skor'], sel['maks'])
        html_rows.append({
            'nip': nip, 'nama': h['nama'],
            'modul': slug, 'judul_modul': judul,
            'slide': h['slide'] if h['slide'] is not None else '',
            'blok': blok,
            'menit_tampil': _menit(h['ms']),
            'jumlah_kata': h['kata'] or '',
            'menit_baca_wajar': _menit(h['wajar']) if h['wajar'] else '',
            'rasio_wajar': round(h['ms'] / h['wajar'], 2) if h['wajar'] else '',
            'status_baca': _status_baca(h['ms'], h['wajar']),
            'persen_terlihat': h['lihat'],
            'pindah_tab': h['pindah'],
            'ditinggal_diam': h['diam'],
            'klik': h['klik'],
            'elemen_dicoba': len(h['objek']),
            'elemen_total': h['total'] or '',
            'persen_dicoba': round(min(1.0, len(h['objek']) / h['total']) * 100) if h['total'] else '',
            'selesai': 'YA' if sel is not None else '',
            'skor_dari_html': skor,
            'isian': json.dumps(h['isian'], ensure_ascii=False) if h['isian'] else '',
            'catatan_html': ' | '.join(h['catatan'])[:3000],
            'elemen_yang_dicoba': '; '.join(sorted(h['objek'])),
        })
    html_rows.sort(key=_urutan_baca)

    return {'slide': slide_rows, 'video': video_rows, 'html': html_rows, 'terpotong': was_truncated()}


# Sampul selalu di depan, Ringkasan selalu di belakang - dua-duanya tidak
# punya nomor slide maupun section, jadi kalau cuma diurut section+nomor
# keduanya numpuk di tempat yang sama dan Ringkasan mendarat di ATAS materi.
_URUT_JENIS = {'hero': 0, 'summary': 2}


def _urutan_baca(r):
    """Kunci urut bersama dua tabel di atas: urutan orang MEMBACA modulnya.

    Peserta tanpa nama didorong ke bawah ('zzz') supaya daftar yang bernama -
    yang hampir selalu jadi yang dicari orang - tidak terselang baris
    '(tanpa identitas)' di tengahnya.
    """
    return (
        (r['nama'] or 'zzz').lower(), str(r['nip']), r['modul'], r['judul_modul'],
        _URUT_JENIS.get(r.get('jenis'), 1),
        str(r.get('section') or ''),
        r['slide'] if isinstance(r['slide'], int) else 9999,
    )


# ---------------------------------------------------------------- REFLEKSI
# Blok Refleksi menulis SATU baris `reflection_answer` per poin (jawaban
# sebagai TEKS, bukan nomor opsi) plus satu penanda `reflection_submit`
# per kali kirim. Dipecah per poin karena tabel menolak baris > 8 KB dan
# penolakan membuang seluruh batch (lihat catatan di shell-template.html).
# Semua baris satu kali kirim memakai `sub` (waktu kirim) yang sama.
#
# Peserta yang pindah perangkat masih bisa mengirim lagi; yang dipakai
# kiriman PERTAMA (`sub` terkecil per peserta+blok), karena itulah yang
# terkunci di layarnya.
REFLEKSI_JAWAB = 'reflection_answer'
REFLEKSI_EVENT = 'reflection_submit'


def refleksi_rows(module_slug):
    """Kiriman refleksi satu modul: satu entri per (peserta, blok)."""
    rows = _tanpa_uji(fetch_rows(
        module_slug=module_slug,
        columns='session_id,learner_id,learner_name,event_type,payload,created_at',
        event_type=REFLEKSI_JAWAB))
    # (pemilik, blok) -> {sub: entri}
    kirim = {}
    for r in rows:
        p = r.get('payload') or {}
        if not p.get('block') or p.get('sub') is None:
            continue
        pemilik = r.get('learner_id') or f"?{r.get('session_id')}"
        per_sub = kirim.setdefault((pemilik, p['block']), {})
        e = per_sub.get(p['sub'])
        if e is None:
            e = per_sub[p['sub']] = {
                'learner_id': r.get('learner_id') or '',
                'learner_name': r.get('learner_name') or '',
                'block': p['block'],
                'slide': p.get('slide'),
                'judul_slide': p.get('judul_slide') or '',
                'dikirim': r.get('created_at') or '',
                'jawaban': {},
            }
        if r.get('learner_name') and not e['learner_name']:
            e['learner_name'] = r['learner_name']
        # Baris yang sama bisa tiba dua kali (kirim ulang dari antrean).
        e['jawaban'][p.get('id')] = {
            'id': p.get('id'), 'no': p.get('no') or 0, 'q': p.get('q') or '',
            'tipe': 'isian' if p.get('tipe') == 'isian' else 'pilihan',
            'pilihan': p.get('pilihan') or [], 'lainnya': p.get('lainnya') or '',
            'teks': p.get('teks') or '',
        }
        if (r.get('created_at') or '') < (e['dikirim'] or '~'):
            e['dikirim'] = r['created_at']
    hasil = []
    for per_sub in kirim.values():
        pertama = per_sub[min(per_sub)]
        pertama['jumlah_kirim'] = len(per_sub)
        pertama['jawaban'] = sorted(pertama['jawaban'].values(), key=lambda j: j['no'])
        hasil.append(pertama)
    return sorted(hasil, key=lambda x: ((x['learner_name'] or '').lower(), x['learner_id'], x['slide'] or 0))
