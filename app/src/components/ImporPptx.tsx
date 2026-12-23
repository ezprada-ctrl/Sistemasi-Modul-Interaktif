import { useEffect, useState } from 'react';
import type { DraftSlide, ModuleData, Slide } from '../types';
import { extractPptx } from '../api';
import { uid as makeId, renumberModule } from '../types';
import BarProgres from './BarProgres';

interface Props {
  bank: DraftSlide[];
  setBank: (b: DraftSlide[]) => void;
  module: ModuleData;
  setModule: (m: ModuleData) => void;
  // Section tujuan; null = jendelanya tertutup. Komponennya tetap terpasang
  // supaya unggahan yang sedang jalan tidak kehilangan status kalau ditutup.
  sectionId: string | null;
  onClose: () => void;
  onDitambahkan: (ids: string[]) => void;
}

// Draft slide -> slide modul. Teksnya dibiarkan memakai baris baru asli:
// generator.py yang mengubahnya jadi <br>, sama seperti ketikan manual.
function jadiSlide(draft: DraftSlide, sectionId: string): Slide {
  const restText = draft.texts.join('\n\n');
  const blocks: Slide['blocks'] = [];
  if (restText) blocks.push({ id: makeId('block'), type: 'card', bodyHtml: restText });
  draft.images.forEach(img => { blocks.push({ id: makeId('block'), type: 'image', src: img }); });
  draft.tables.forEach(rows => {
    blocks.push({ id: makeId('block'), type: 'dtable', headers: rows[0] || [], rows: rows.slice(1) });
  });
  return {
    id: makeId('slide'),
    number: 0,
    sectionId,
    title: draft.texts[0]?.split('\n')[0] || `Slide ${draft.slideNo}`,
    kickerLabel: '',
    blocks,
    sourceSlideNo: draft.slideNo,
  };
}

export default function ImporPptx({ bank, setBank, module, setModule, sectionId, onClose, onDitambahkan }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [dipilih, setDipilih] = useState<Set<number>>(new Set());
  const terbuka = sectionId !== null;

  function countAdded(slideNo: number) {
    return module.slides.filter(sl => sl.sourceSlideNo === slideNo).length;
  }

  // Tiap kali dibuka: yang belum pernah masuk modul langsung tercentang.
  useEffect(() => {
    if (terbuka) setDipilih(new Set(bank.filter(s => !countAdded(s.slideNo)).map(s => s.slideNo)));
  }, [terbuka, bank]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!terbuka) return;
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') onClose(); }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError('');
    try {
      const slides = await extractPptx(file);
      setBank(slides);
    } catch (err: any) {
      setError(err.message || 'Gagal upload');
    } finally {
      setLoading(false);
    }
  }

  function toggle(slideNo: number) {
    const next = new Set(dipilih);
    if (!next.delete(slideNo)) next.add(slideNo);
    setDipilih(next);
  }

  const tujuan = module.sections.find(s => s.id === sectionId);
  if (!tujuan) return null;

  function masukkan() {
    const baru = bank.filter(d => dipilih.has(d.slideNo)).map(d => jadiSlide(d, tujuan!.id));
    setModule(renumberModule({ ...module, slides: [...module.slides, ...baru] }));
    onDitambahkan(baru.map(s => s.id));
    onClose();
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(10,10,12,0.5)', backdropFilter: 'blur(2px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 20,
    }}>
      <div className="panel" role="dialog" aria-label="Impor dari PPTX" style={{
        width: 'min(720px, 100%)', maxHeight: '86vh', display: 'flex', flexDirection: 'column',
        padding: 0, boxShadow: 'var(--shadow-lg)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
          <b>Impor dari PPTX</b>
          <button className="btn-sm" data-demo="impor-tutup" onClick={onClose}>Tutup</button>
        </div>
        <div style={{ padding: '14px 18px', overflow: 'auto' }}>
          <p className="hint" style={{ marginTop: 0, marginBottom: 10 }}>
            Masuk ke: <b>{tujuan.short}</b>. Pilih berkas PPTX (maks 20MB), lalu centang slide yang mau dipakai.
          </p>
          <input type="file" accept=".pptx" onChange={onUpload} />
          {loading && <BarProgres label="Mengunggah & mengekstrak PPTX…" kunci="ekstrak-pptx" />}
          {error && <p style={{ color: 'var(--danger)', marginTop: 10 }}>{error}</p>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
            {bank.map(s => (
              <label className="panel" key={s.slideNo} style={{ display: 'flex', gap: 12, padding: 12, cursor: 'pointer' }}>
                <input type="checkbox" checked={dipilih.has(s.slideNo)} onChange={() => toggle(s.slideNo)} style={{ alignSelf: 'flex-start', width: 'auto' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ fontSize: 13.5 }}>Slide asli #{s.slideNo}</b>
                  {countAdded(s.slideNo) > 0 && (
                    <span style={{ fontSize: 11.5, color: 'var(--success)', fontWeight: 600, marginLeft: 8 }}>
                      ✓ Sudah ditambahkan ({countAdded(s.slideNo)}×)
                    </span>
                  )}
            <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
              <div style={{ flex: 1, fontSize: 13, color: 'var(--text-dim)', whiteSpace: 'pre-wrap' }}>
                {s.texts.join('\n---\n') || <i style={{ color: 'var(--text-faint)' }}>(tidak ada teks terdeteksi)</i>}
              </div>
              {s.images.length > 0 && (
                <div style={{ display: 'flex', gap: 6 }}>
                  {s.images.map((img, i) => (
                    <img key={i} src={img} style={{ width: 80, height: 60, objectFit: 'cover', borderRadius: 6, border: '1px solid var(--border)' }} />
                  ))}
                </div>
              )}
            </div>
            {s.tables.length > 0 && <div className="hint" style={{ marginTop: 6 }}>{s.tables.length} tabel terdeteksi</div>}
                </div>
              </label>
            ))}
          </div>
        </div>
        {bank.length > 0 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '12px 18px', borderTop: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="hint">{dipilih.size} dari {bank.length} slide dipilih</span>
              <button className="btn-ghost btn-sm" onClick={() => setDipilih(new Set(dipilih.size === bank.length ? [] : bank.map(s => s.slideNo)))}>
                {dipilih.size === bank.length ? 'Kosongkan' : 'Pilih semua'}
              </button>
            </div>
            <button className="btn-primary" disabled={!dipilih.size || loading} onClick={masukkan}>Masukkan {dipilih.size} slide</button>
          </div>
        )}
      </div>
    </div>
  );
}
