#!/usr/bin/env python3
"""Bangun CSV sintetis 'modul terlengkap' + jawaban benar (truth.json) untuk menguji aktivitas_modul.py.
Semua jenis event aplikasi dipakai. Jawaban benar dicatat di sini, bukan dihitung ulang dari CSV."""
import csv, json, math, random, sys, statistics, datetime as dt
from collections import Counter, defaultdict

import os; random.seed(int(os.environ.get("SEED", "11")))
OUT = sys.argv[1]; TRUTH = sys.argv[2]
UTC = dt.timezone.utc
BASE = dt.datetime(2026, 10, 5, 1, 0, tzinfo=UTC)
SLUG = 'uji_modul_lengkap-xyz-1'
PATH = ['hero', 'slide-1', 'slide-2', 'slide-3', 'quiz-a', 'slide-4', 'slide-5', 'slide-6', 'quiz-b', 'summary']
SECT = {'slide-1': 'a', 'slide-2': 'a', 'slide-3': 'a', 'quiz-a': 'a', 'slide-4': 'b', 'slide-5': 'b', 'slide-6': 'b', 'quiz-b': 'b'}
KIND = lambda k: 'hero' if k == 'hero' else 'summary' if k == 'summary' else 'quiz' if k.startswith('quiz') else 'slide'
NUM = lambda k: int(k.split('-')[1]) if k.startswith('slide-') else (1 if k == 'hero' else None)
LABEL = {k: f'Judul {k}' for k in PATH}
QKEY = {'a': [1, 2, 0], 'b': [3, 0, 2]}            # indeks opsi benar tiap soal
QP1 = {'a': [.8, .5, .3], 'b': [.7, .6, .4]}        # peluang benar percobaan pertama
QMODE = {'a': dict(mode='nilai', min_lulus_persen=60, maks_percobaan=3), 'b': dict(mode='gerbang', min_lulus_persen=100, maks_percobaan=0)}
META = dict(identity_source='manual', module_title='Modul Uji Lengkap', total_slide=6, total_video=2, total_interaktif=8,
            total_articulate=1, art_aktif=2, art_total_objek=12, section_titles={'a': 'Bagian A', 'b': 'Bagian B'},
            scorm_version=None, screen='1366x768', touch=False, tz_offset_min=-420,
            ua='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36')

rows = []; rid = [5000]
def add(sess, lid, name, et, payload, t):
    rid[0] += 1
    rows.append(dict(client_ts=t.isoformat(timespec='milliseconds'), created_at=(t + dt.timedelta(milliseconds=300)).isoformat(),
                     event_type=et, id=rid[0], learner_id=f'="{lid}"' if lid else '', learner_name=name or '',
                     module_slug=SLUG, payload=json.dumps(payload, ensure_ascii=False), session_id=sess))

T = dict(n=0, reach=Counter(), stop=Counter(), end=0, items_all=0, items_per_jenis=Counter(), item_keys=set(),
         video={}, kc_first={}, kc_n=Counter(), quiz_first_pass=Counter(), quiz_final_pass=Counter(), quiz_submit=Counter(),
         quiz_item_first=defaultdict(lambda: [0, 0]), rw_slides=Counter(), art_done=0, art_aktif=0, art_ms=[], art_klik=[],
         refl_senders=0, refl_first_choice=Counter(), notes_alive=0, notes_deleted=0, sessions=0, multi_sess=0, test_rows=0,
         dup_added=0, art_obj=[], per_slide_ms=defaultdict(dict))

NAMES = ['Ayu', 'Bima', 'Citra', 'Dewi', 'Eko', 'Fajar', 'Gita', 'Hadi', 'Indra', 'Jaya']
def lid_of(i): return f'19900101201501{100000 + i:06d}'

def simulate(i, lid, name, truth=True, force_sess=None):
    sess_n = force_sess or random.choice([1, 1, 2])
    sids = [f's{i}-{k}-{random.randrange(10**6):06d}' for k in range(sess_n)]
    t = BASE + dt.timedelta(days=i % 9, hours=i % 5, minutes=i)
    stop = random.choices(range(len(PATH)), weights=[1, 3, 3, 2, 2, 2, 3, 3, 4, 3])[0]
    reached = PATH[:stop + 1]
    cur_s = 0; sid = sids[0]; tstep = lambda s: t + dt.timedelta(seconds=s)
    add(sid, lid, name, 'session_start', dict(META), t); t += dt.timedelta(seconds=2)
    split_at = (len(reached) // 2) if sess_n == 2 else None
    tr = dict(reach=set(), items=set(), jenis={}, vid={}, kc={}, art=None, refl=None, quiz={})
    total_ms = 0; slide_ms = {}
    def ev(et, p, dtm=1.0):
        nonlocal t
        add(sid, lid, name, et, p, t); t += dt.timedelta(seconds=dtm)
    for si, k in enumerate(reached):
        if split_at is not None and si == split_at:
            ev('session_end', dict(total_ms=total_ms, reason='pagehide'))
            cur_s = 1; sid = sids[1]; t += dt.timedelta(hours=5)
            add(sid, lid, name, 'session_start', dict(META), t); t += dt.timedelta(seconds=2); total_ms = 0
        ms = int(random.lognormvariate(math.log(9000 if k not in ('summary',) else 5000), 0.9)) + 450
        sec = SECT.get(k)
        tr['reach'].add(k); slide_ms[k] = slide_ms.get(k, 0) + ms
        # --- komponen di slide ini
        if k == 'slide-1' and random.random() < .55:
            p100 = random.choice([20, 60, 100, 100]); skip = random.random() < .2; rate = 1.5 if random.random() < .1 else None
            for pc in sorted({min(p100, 25), p100}):
                ev('video_progress', dict(block='yt1', persen=pc, slide=1, rate=rate, skip=True if skip else None), .5)
            tr['vid']['yt1'] = (p100, skip, rate)
        if k == 'slide-2':
            for j in range(3):
                if random.random() < .55:
                    for _ in range(random.choice([1, 1, 2])):
                        ev('interaction', dict(jenis='accordion', id=f'acc-2-{j}', idx=None, slide=2), .4)
                    tr['items'].add(('accordion', f'acc-2-{j}', None))
            if si + 1 < len(reached) and random.random() < .8:     # KC saat meninggalkan slide
                for soal, corr in ((1, 1), (2, 0)):
                    ok = random.random() < .6
                    pick = corr if ok else (corr + 1) % 3
                    ev('kc_answer', dict(block='kc1', soal=soal, dipilih=pick, benar=ok), .6)
                    tr['kc'][(soal)] = ok
                    if soal == 2 and not ok:      # perOption: ulang sampai benar
                        ev('kc_answer', dict(block='kc1', soal=2, dipilih=corr, benar=True), .6)
        if k == 'slide-3':
            if random.random() < .5:
                ev('interaction', dict(jenis='modal', id='mdl-3-0', idx=None, slide=3), .4); tr['items'].add(('modal', 'mdl-3-0', None))
            if random.random() < .4:
                pc = random.choice([30, 100]); ev('video_progress', dict(block='up1', persen=pc, slide=3, rate=None, skip=None), .5)
                tr['vid']['up1'] = (pc, False, None)
        if k == 'slide-4':
            for j in range(3):
                if random.random() < .6:
                    ev('interaction', dict(jenis='tabs', id='tb-4-0', idx=j, slide=4), .4)
                    if j > 0: tr['items'].add(('tabs', 'tb-4-0', j))
        if k == 'slide-5':
            for j in range(3):
                if random.random() < .6:
                    ev('interaction', dict(jenis='flow', id='fl-5-0', idx=j, slide=5), .4)
                    if j > 0: tr['items'].add(('flow', 'fl-5-0', j))
            if random.random() < .55:
                nsub = 2 if random.random() < .15 else 1
                for s_ in range(nsub):
                    sub = int(t.timestamp() * 1000) + s_ * 100000
                    choice = random.choice(['Setuju', 'Ragu', 'Tidak setuju']) if s_ == 0 else 'Setuju'
                    ev('reflection_answer', dict(block='rf1', sub=sub, slide=5, judul_slide='J', id='r1', no=1, q='Pendapatmu?',
                                                 tipe='pilihan', pilihan=[choice], lainnya='', teks=''), .2)
                    ev('reflection_answer', dict(block='rf1', sub=sub, slide=5, judul_slide='J', id='r2', no=2, q='Alasan?',
                                                 tipe='isian', pilihan=[], lainnya='', teks='alasan ' * random.randint(1, 8)), .2)
                    ev('reflection_submit', dict(block='rf1', sub=sub, slide=5, total=2), .3)
                    if s_ == 0: tr['refl'] = choice
        if k == 'slide-6':
            if random.random() < .8:
                objek = random.sample([f'o{n}' for n in range(12)], random.randint(1, 8))
                a_ms = random.randint(20000, 400000); klik = len(objek) + random.randint(0, 5)
                ev('articulate_aktif', dict(blok='art1', ms=a_ms, klik=klik, objek=objek), .5)
                tr['art'] = (a_ms, klik, len(objek))
            if random.random() < .6:
                ev('articulate_selesai', dict(blok='art1', status='passed'), .5); tr['art_done'] = True
        if k.startswith('quiz-'):
            if random.random() < .35:
                ev('reading_warning', dict(section=sec, choice=random.choice(['yakin', 'kembali']),
                                           slides=[1, 3] if sec == 'a' else [4, 6]), .5)
                for s_ in ([1, 3] if sec == 'a' else [4, 6]): T['rw_slides'][s_] += 1 if truth else 0
            maxp = QMODE[sec]['maks_percobaan'] or 3
            attempt = 0; best = 0; passed_ever = False; sub_log = []
            while attempt < maxp:
                attempt += 1
                p_ok = [min(.97, x + .15 * (attempt - 1)) for x in QP1[sec]]
                score = 0; first_att_items = []
                for q in range(3):
                    ok = random.random() < p_ok[q]
                    pick = QKEY[sec][q] if ok else (QKEY[sec][q] + 1 + random.randrange(3)) % 4
                    if not ok and pick == QKEY[sec][q]: pick = (pick + 1) % 4
                    ev('quiz_answer', dict(section=sec, soal=q + 1, dipilih=pick, benar=ok), .5)
                    score += ok; first_att_items.append(ok)
                    if attempt == 1: tr['quiz'].setdefault(sec, {'items': {}})['items'][q + 1] = ok
                total = 3; need = math.ceil(total * QMODE[sec]['min_lulus_persen'] / 100)
                lulus = score >= need; best = max(best, score); passed_ever = passed_ever or lulus
                ev('quiz_submit', dict(section=sec, skor=score, total=total, persen=round(score / total * 100), lulus=lulus,
                                       percobaan=attempt, skor_terbaik=best, persen_terbaik=round(best / total * 100),
                                       lulus_terbaik=passed_ever, **QMODE[sec]), .8)
                sub_log.append(lulus)
                if attempt == 1: tr['quiz'][sec]['first_pass'] = lulus
                if lulus: break
                if random.random() < .75: ev('quiz_retry', dict(section=sec), .3)
                else: break
            tr['quiz'][sec]['final'] = passed_ever; tr['quiz'][sec]['attempts'] = attempt
        # ko-kreasi
        if k.startswith('slide-') and random.random() < .06:
            nid = f'n-{i}-{k}'; ts0 = int(t.timestamp() * 1000)
            ev('cocreation_note', dict(id=nid, slide=NUM(k), judul='J', judulSection='S', text='catatan awal', ts=ts0, rev=ts0, deleted=False), .3)
            fin = 'alive'
            if random.random() < .5:
                ev('cocreation_note', dict(id=nid, slide=NUM(k), judul='J', judulSection='S', text='catatan sunting', ts=ts0, rev=ts0 + 5000, deleted=False), .3)
            if random.random() < .3:
                ev('cocreation_note', dict(id=nid, slide=NUM(k), judul='J', judulSection='S', text='x', ts=ts0, rev=ts0 + 9000, deleted=True), .3); fin = 'deleted'
            tr.setdefault('notes', []).append(fin)
        # slide_view (setelah komponen, seperti aplikasi: dicatat saat slide ditutup)
        ev('slide_view', dict(key=k, label=LABEL[k], kind=KIND(k), num=NUM(k), section=sec if KIND(k) in ('slide', 'quiz') else None, ms=ms), 1)
        total_ms += ms
        # sesekali kunjungan ulang yang kedua
        if k in ('slide-1', 'slide-2') and random.random() < .15:
            ms2 = random.randint(500, 4000); ev('slide_view', dict(key=k, label=LABEL[k], kind=KIND(k), num=NUM(k), section=sec, ms=ms2), 1)
            slide_ms[k] += ms2; total_ms += ms2
    if random.random() < .9:
        ev('session_end', dict(total_ms=total_ms + random.randint(0, 600000), reason='pagehide'))
    # --- catat kebenaran
    if truth:
        T['n'] += 1; T['sessions'] += sess_n; T['multi_sess'] += (sess_n >= 2)
        for k in tr['reach']: T['reach'][k] += 1
        T['stop'][reached[-1]] += 1
        T['end'] += ('summary' in tr['reach'])
        for it in tr['items']: T['item_keys'].add(it)
        T['items_all'] += (len(tr['items']) == 8)
        for b, (p, s, r) in tr['vid'].items():
            v = T['video'].setdefault(b, dict(mulai=0, p100=0, skip=0, rate=0)); v['mulai'] += 1; v['p100'] += (p >= 100); v['skip'] += s; v['rate'] += (r is not None)
        if tr['kc']: T['kc_n'][1] += 1
        for soal, ok in tr['kc'].items():
            T['kc_first'].setdefault(soal, [0, 0]); T['kc_first'][soal][1] += 1; T['kc_first'][soal][0] += ok
        for sec, q in tr['quiz'].items():
            T['quiz_submit'][sec] += 1; T['quiz_first_pass'][sec] += q['first_pass']; T['quiz_final_pass'][sec] += q['final']
            for qi, ok in q['items'].items():
                T['quiz_item_first'][f'{sec}|{qi}'][1] += 1; T['quiz_item_first'][f'{sec}|{qi}'][0] += ok
        T['art_done'] += bool(tr.get('art_done'))
        if tr['art']: T['art_aktif'] += 1; T['art_ms'].append(tr['art'][0]); T['art_klik'].append(tr['art'][1]); T['art_obj'].append(tr['art'][2])
        if tr['refl']: T['refl_senders'] += 1; T['refl_first_choice'][tr['refl']] += 1
        for fin in tr.get('notes', []): T['notes_alive'] += (fin == 'alive'); T['notes_deleted'] += (fin == 'deleted')
        for k, v in slide_ms.items(): T['per_slide_ms'][k][lid] = v
    return sids

# ---- peserta nyata
real_ids = []
NPES = int(os.environ.get('NPES', '60'))
for i in range(NPES):
    simulate(i, lid_of(i), NAMES[i % 10] + f' {i}')
    real_ids.append(lid_of(i))
# ---- akun uji (nama bawaan skrip) -> harus keluar
for j, nm in enumerate(['contoh', 'ikram']):
    simulate(900 + j, f'1988888888888888{j}0', nm, truth=False)
# ---- sesi dev_mode (seluruh sesi dibuang) milik pengguna yang HANYA punya sesi itu
sid_dev = simulate(NPES + 50, lid_of(NPES + 50), 'Dev Orang', truth=False, force_sess=1)
add(sid_dev[0], lid_of(NPES + 50), 'Dev Orang', 'dev_mode', {}, BASE + dt.timedelta(days=20))
# ---- sesi ditandai uji (tandai_uji) milik pengguna nyata: hanya sesi keduanya
i_tag = NPES + 1; sid_tag = simulate(i_tag, lid_of(i_tag), 'Ditandai Orang', truth=False, force_sess=1)
add(sid_tag[0], None, None, 'tandai_uji', dict(learner_id=lid_of(i_tag), learner_name='Ditandai Orang', alasan='uji'), BASE + dt.timedelta(days=21))
# ---- preflight
for q in range(2):
    add(f'preflight-{q}', None, None, 'preflight', dict(module_title='x', ua='y', di_iframe=False, href='z'), BASE + dt.timedelta(days=22, minutes=q))
# ---- baris kembar persis (antrean kirim ulang)
sv_rows = [r for r in rows if r['event_type'] == 'slide_view' and r['learner_id'] != '' and 'contoh' not in r['learner_name']]
dup_rows = random.sample(sv_rows, 25)
for r in dup_rows:
    r2 = dict(r); rid[0] += 1; r2['id'] = rid[0]; rows.append(r2)
T['dup_added'] = len(dup_rows)

rows.sort(key=lambda r: r['id'])
with open(OUT, 'w', newline='', encoding='utf-8-sig') as f:
    w = csv.DictWriter(f, fieldnames=['client_ts', 'created_at', 'event_type', 'id', 'learner_id', 'learner_name', 'module_slug', 'payload', 'session_id'])
    w.writeheader(); w.writerows(rows)

truth = dict(peserta=T['n'], sesi=T['sessions'], multi_sesi=T['multi_sess'], reach=dict(T['reach']), stop=dict(T['stop']), sampai_akhir=T['end'],
             butir_unik=len(T['item_keys']), butir_per_jenis=dict(Counter(j for j, _, _ in T['item_keys'])), semua_butir=T['items_all'],
             video=T['video'], kc_first={str(k): v for k, v in T['kc_first'].items()}, kc_peserta=T['kc_n'][1],
             kuis_submit=dict(T['quiz_submit']), kuis_lulus_pertama=dict(T['quiz_first_pass']), kuis_lulus_akhir=dict(T['quiz_final_pass']),
             kuis_butir_pertama={k: v for k, v in T['quiz_item_first'].items()}, rw_slides={str(k): v for k, v in T['rw_slides'].items()},
             art_selesai=T['art_done'], art_aktif=T['art_aktif'], art_median_menit=statistics.median(T['art_ms']) / 60000 if T['art_ms'] else None,
             art_median_klik=statistics.median(T['art_klik']) if T['art_klik'] else None,
             art_median_objek=statistics.median(T['art_obj']) if T['art_obj'] else None,
             refl_pengirim=T['refl_senders'], refl_pilihan_pertama=dict(T['refl_first_choice']),
             catatan_hidup=T['notes_alive'], catatan_dihapus=T['notes_deleted'], kembar_ditambah=T['dup_added'],
             median_detik_slide1=statistics.median(T['per_slide_ms']['slide-1'].values()) / 1000)
json.dump(truth, open(TRUTH, 'w'), indent=1, ensure_ascii=False)
print('baris:', len(rows), 'peserta nyata:', T['n'])
