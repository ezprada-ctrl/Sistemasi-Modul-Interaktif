import { useEffect, useRef, useState } from 'react';

/* Bar progres pengganti tulisan "Memuat…".
 *
 * Dua cara kerja:
 *  - `persen` diisi  → angka SUNGGUHAN (mis. 3 dari 5 bagian, byte terunggah).
 *  - `persen` kosong → PERKIRAAN. Kebanyakan pemuatan di aplikasi ini satu
 *    permintaan ke server yang tidak mengabarkan sudah sampai mana, jadi
 *    persentasenya ditaksir dari berapa lama pemuatan yang SAMA biasanya makan
 *    waktu di peramban ini (diingat per `kunci`). Bar mendekati 95% dan
 *    berhenti di situ sampai datanya benar-benar tiba - tidak pernah mengaku
 *    selesai duluan. Ditandai "≈" supaya jujur bahwa ini taksiran.
 */
const DURASI_AWAL = 3000;
const kunciSimpan = (k: string) => `bar-progres:durasi:${k}`;

function durasiBiasa(kunci?: string): number {
  if (!kunci) return DURASI_AWAL;
  try {
    const v = Number(localStorage.getItem(kunciSimpan(kunci)));
    return v > 200 ? v : DURASI_AWAL;
  } catch { return DURASI_AWAL; }
}

interface Props {
  label: string;
  persen?: number | null;
  /** Nama jenis pemuatan, buat mengingat lama biasanya (khusus perkiraan). */
  kunci?: string;
  kecil?: boolean;
  style?: React.CSSProperties;
}

export default function BarProgres({ label, persen, kunci, kecil, style }: Props) {
  const pasti = typeof persen === 'number' && isFinite(persen);
  const mulai = useRef(performance.now());
  const [taksiran, setTaksiran] = useState(0);

  useEffect(() => {
    if (pasti) return;
    const durasi = durasiBiasa(kunci);
    const t0 = mulai.current;
    const id = window.setInterval(() => {
      const t = performance.now() - t0;
      // Kurva melambat: ~63% di separuh durasi biasa, ~86% saat durasinya
      // habis, lalu merayap mendekati 95%.
      setTaksiran(95 * (1 - Math.exp(-t / (durasi / 2))));
    }, 120);
    return () => {
      window.clearInterval(id);
      // Lama pemuatan kali ini diingat (dirata-rata dengan yang lalu) supaya
      // taksiran berikutnya makin pas.
      if (!kunci) return;
      const lama = performance.now() - t0;
      if (lama < 150) return;
      try {
        const dulu = Number(localStorage.getItem(kunciSimpan(kunci))) || lama;
        localStorage.setItem(kunciSimpan(kunci), String(Math.round(dulu * 0.6 + lama * 0.4)));
      } catch { /* mode privat - taksiran tetap jalan dengan durasi awal */ }
    };
  }, [pasti, kunci]);

  const nilai = Math.max(0, Math.min(100, pasti ? (persen as number) : taksiran));
  const angka = Math.round(nilai);

  return (
    <div className={`bar-progres${kecil ? ' kecil' : ''}`} style={style}
         role="progressbar" aria-label={label}
         aria-valuemin={0} aria-valuemax={100} aria-valuenow={angka}
         aria-valuetext={pasti ? `${angka}%` : `kira-kira ${angka}%`}>
      <div className="bar-progres-teks">
        <span className="bar-progres-label">{label}</span>
        <span className="bar-progres-angka" title={pasti ? undefined : 'Perkiraan, dari lama pemuatan yang sama sebelumnya'}>
          {pasti ? '' : '≈ '}{angka}%
        </span>
      </div>
      <div className="bar-progres-jalur">
        <div className="bar-progres-isi" style={{ width: `${nilai}%` }} />
      </div>
    </div>
  );
}
