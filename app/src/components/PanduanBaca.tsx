import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { panduanLoad, panduanVerify, panduanSave } from '../api';
import { KELOMPOK, KENAPA, KOSONG, bacaSuntingan, pasangSuntingan, susunSimpanan, teksKenapa, teksTitik, useSuntingan } from '../ccPenjelasan';
import type { Suntingan } from '../ccPenjelasan';
import Icon from './Icon';

/* Panduan "Cara baca tabel": satu baris per titik, dikelompokkan sesuai tab.
   Teksnya dari ccPenjelasan.ts, sumber yang sama dengan popup di tabel; hasil
   suntingan lewat tombol Edit berlaku untuk keduanya sekaligus. */

const KARTU: CSSProperties = { border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '8px 10px 10px', marginBottom: 10 };

export default function PanduanBaca() {
  const [buka, setBuka] = useState(false);
  const isi = useSuntingan();
  const [kelompok, setKelompok] = useState(1);   // Per Modul: tabel yang pertama dibuka
  // 'baca' -> 'sandi' (minta password) -> 'sunting'. Password DICEK di
  // backend; di sini cuma disimpan sementara buat dikirim ulang saat Simpan.
  const [tahap, setTahap] = useState<'baca' | 'sandi' | 'sunting'>('baca');
  const [sandi, setSandi] = useState('');
  const [draf, setDraf] = useState<Suntingan>(KOSONG);
  const [pesan, setPesan] = useState('');
  const [sibuk, setSibuk] = useState(false);

  useEffect(() => {
    // Dimuat sejak awal, bukan waktu panduan dibuka: popup di tabel juga
    // memakainya. Gagal memuat = tetap tampil isi bawaan.
    panduanLoad().then(p => pasangSuntingan(bacaSuntingan(p))).catch(() => {});
  }, []);

  useEffect(() => {
    if (!buka || tahap === 'sunting') return;   // Esc tidak boleh membuang suntingan
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') tutup(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [buka, tahap]);

  function batal() { setTahap('baca'); setSandi(''); setPesan(''); }
  function tutup() { batal(); setBuka(false); }

  async function cekSandi() {
    setSibuk(true); setPesan('');
    try {
      await panduanVerify(sandi);
      setDraf(isi);
      setTahap('sunting');
    } catch (e) { setPesan((e as Error).message); }
    setSibuk(false);
  }

  async function simpan() {
    setSibuk(true); setPesan('');
    try {
      // Dibaca ulang tepat sebelum menyimpan. Kalau gagal, penyimpanan batal:
      // lebih baik diulang daripada menghapus panduan lama yang ada di server.
      const baru = susunSimpanan(draf, await panduanLoad());
      await panduanSave(sandi, baru);
      pasangSuntingan(bacaSuntingan(baru)); setTahap('baca'); setSandi('');
    } catch (e) { setPesan((e as Error).message); }
    setSibuk(false);
  }

  return (
    <>
      <button className="btn-ghost btn-sm" onClick={() => setBuka(true)} data-demo="cc-panduan"
              title="Arti tiap kolom, tanda, dan tombol di halaman ini">
        <Icon name="book" /> Cara baca tabel
      </button>
      {buka && (
        <div onClick={() => { if (tahap !== 'sunting') tutup(); }} style={{
          position: 'fixed', inset: 0, maxWidth: '100vw', maxHeight: '100dvh', zIndex: 200, background: 'rgba(0,0,0,.35)',
          display: 'flex', justifyContent: 'flex-end',
        }}>
          <aside onClick={e => e.stopPropagation()} role="dialog" aria-label="Cara baca tabel" style={{
            width: 'min(900px, 100%)', height: '100%', overflowY: 'auto', background: 'var(--surface)',
            borderLeft: '1px solid var(--border)', boxShadow: 'var(--shadow-lg)', padding: '20px 22px 40px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <h3 style={{ margin: 0 }}>{tahap === 'sunting' ? 'Sunting panduan' : 'Cara baca tabel'}</h3>
              <span style={{ marginLeft: 'auto', display: 'flex', gap: 6 }}>
                {tahap === 'baca' && (
                  <button className="btn-ghost btn-sm" onClick={() => setTahap('sandi')} data-demo="cc-panduan-edit"><Icon name="pencil" /> Edit</button>
                )}
                {tahap === 'sunting' ? <>
                  <button className="btn-ghost btn-sm" onClick={batal} disabled={sibuk}>Batal</button>
                  <button className="btn-primary btn-sm" onClick={simpan} disabled={sibuk}>{sibuk ? 'Menyimpan…' : 'Simpan'}</button>
                </> : (
                  <button className="btn-ghost btn-sm" onClick={tutup}>Tutup <Icon name="x" /></button>
                )}
              </span>
            </div>

            {tahap === 'sandi' && (
              <div style={{ ...KARTU, marginTop: 12 }}>
                <p className="hint" style={{ margin: '0 0 8px' }}>Masukkan password penyunting panduan.</p>
                <input type="password" autoFocus value={sandi} placeholder="Password"
                       onChange={e => setSandi(e.target.value)}
                       onKeyDown={e => { if (e.key === 'Enter' && sandi) cekSandi(); }}
                       style={{ width: '100%', marginBottom: 8 }} />
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn-primary btn-sm" onClick={cekSandi} disabled={sibuk || !sandi}>{sibuk ? 'Memeriksa…' : 'Masuk'}</button>
                  <button className="btn-ghost btn-sm" onClick={batal}>Batal</button>
                </div>
              </div>
            )}
            {pesan && <p style={{ color: 'var(--danger)', fontSize: 12.5, margin: '8px 0' }}>{pesan}</p>}

            <div className="cc-panduan-tab">
              {KELOMPOK.map((g, i) => (
                <button key={g.judul} className={i === kelompok ? 'btn-primary btn-sm' : 'btn-sm'}
                        aria-pressed={i === kelompok} onClick={() => setKelompok(i)}>{g.judul}</button>
              ))}
            </div>
            <dl className="cc-panduan-daftar">
              {KELOMPOK[kelompok].butir.map(({ kunci }) => {
                const x = teksTitik(kunci, tahap === 'sunting' ? draf : isi)!;
                const ubah = (b: { apa?: string; kapan?: string }) =>
                  setDraf(d => ({ ...d, titik: { ...d.titik, [kunci]: { apa: x.apa, kapan: x.kapan, ...b } } }));
                return (
                  <div key={kunci}>
                    <dt>{x.nama}</dt>
                    {tahap === 'sunting' ? (
                      <dd>
                        <label>Ini apa
                          <textarea rows={2} value={x.apa} onChange={e => ubah({ apa: e.target.value })} />
                        </label>
                        <label>Kapan perlu diperhatikan
                          <textarea rows={2} value={x.kapan} onChange={e => ubah({ kapan: e.target.value })} />
                        </label>
                      </dd>
                    ) : <dd>{x.apa} <span className="kapan">{x.kapan}</span></dd>}
                  </div>
                );
              })}
            </dl>
            {/* key: masuk mode sunting membuka lipatannya tanpa mengunci kliknya. */}
            <details className="cc-panduan-kenapa" key={tahap === 'sunting' ? 'sunting' : 'baca'} open={tahap === 'sunting' || undefined}>
              <summary>Kenapa dihitung begitu</summary>
              {KENAPA.map(k => tahap === 'sunting' ? (
                <label key={k.kunci} style={{ marginTop: 10 }}>{k.judul}
                  <textarea rows={3} value={teksKenapa(k, draf)}
                            onChange={e => { const v = e.target.value; setDraf(d => ({ ...d, kenapa: { ...d.kenapa, [k.kunci]: v } })); }} />
                </label>
              ) : (
                <details key={k.kunci}>
                  <summary>{k.judul}</summary>
                  <p>{teksKenapa(k, isi)}</p>
                </details>
              ))}
            </details>
            {tahap === 'sunting' && (
              <div style={{ marginTop: 18, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                <button className="btn-ghost btn-sm" onClick={() => setDraf(KOSONG)}
                        title="Semua teks kembali ke isi bawaan aplikasi. Belum tersimpan sampai Simpan ditekan.">
                  <Icon name="reset" /> Kembalikan ke isi bawaan
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
