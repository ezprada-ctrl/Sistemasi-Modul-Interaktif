import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { teksTitik, useSuntingan } from '../ccPenjelasan';

/* Popup penjelasan Command Center. Cuma ADA SATU di layar (PopupPenjelasan,
   dipasang sekali di CommandCenter); yang ditebar di tabel hanya penandanya:
     <Jelas k="tatap">Tatap Layar</Jelas>             tulisan / tanda
     <TombolJelas k="u-ai"><button/></TombolJelas>    tombol, plus ⓘ di layar sentuh
   Penanda bersarang aman: yang paling dalam yang menang, jadi tidak pernah
   muncul dua popup sekaligus.
   `k` boleh beberapa kunci dipisah spasi. `rinci` = keterangan khusus baris
   itu (nama varian, alasan 🤖, dst.), tampil di bawah penjelasan umumnya. */

export function Jelas({ k, rinci, tab = true, polos, style, children, label }: {
  k: string; rinci?: string; tab?: boolean; polos?: boolean; style?: CSSProperties; children: ReactNode; label?: string;
}) {
  return (
    <span className={polos ? 'cc-jelas polos' : 'cc-jelas'} data-jelas={k} data-jelas-rinci={rinci || undefined}
          tabIndex={tab ? 0 : undefined} role={label ? 'img' : undefined} aria-label={label} style={style}>
      {children}
    </span>
  );
}

export function TombolJelas({ k, rinci, nama, style, children }: {
  k: string; rinci?: string; nama: string; style?: CSSProperties; children: ReactNode;
}) {
  return (
    <span className="cc-tombol-jelas" data-jelas={k} data-jelas-rinci={rinci || undefined} data-jelas-tombol="" style={style}>
      {children}
      <InfoSentuh k={k} rinci={rinci} nama={nama} />
    </span>
  );
}

/** ⓘ yang hanya tampil di layar sentuh. */
export function InfoSentuh({ k, rinci, nama }: { k: string; rinci?: string; nama: string }) {
  return (
    <button type="button" className="cc-info" data-jelas={k} data-jelas-rinci={rinci || undefined}
            aria-label={`Penjelasan ${nama}`}>ⓘ</button>
  );
}

const ID = 'cc-popup-penjelasan';
const JARAK = 12;
const cari = (e: Event) => (e.target instanceof Element ? e.target.closest<HTMLElement>('[data-jelas]') : null);

export default function PopupPenjelasan() {
  const suntingan = useSuntingan();
  const [aktif, setAktif] = useState<HTMLElement | null>(null);
  const kotak = useRef<HTMLDivElement>(null);

  function letakkan() {
    const p = kotak.current;
    if (!p || !aktif) return;
    const r = aktif.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight;
    // Area yang TERLIHAT, bukan window.innerWidth: di HP angka itu ikut melebar
    // kalau ada bagian halaman yang lebih lebar dari layar, atau saat dicubit.
    const v = window.visualViewport;
    const kiri = (v?.offsetLeft ?? 0) + JARAK, kanan = (v?.offsetLeft ?? 0) + (v?.width ?? window.innerWidth) - JARAK;
    const puncak = (v?.offsetTop ?? 0) + JARAK, dasar = (v?.offsetTop ?? 0) + (v?.height ?? window.innerHeight) - JARAK;
    const bawah = r.bottom + 6, atas = r.top - 6 - h;
    const y = bawah + h <= dasar || atas < puncak ? bawah : atas;
    p.style.left = `${Math.max(kiri, Math.min(r.left, kanan - w))}px`;
    p.style.top = `${Math.max(puncak, Math.min(y, dasar - h))}px`;
  }
  useLayoutEffect(letakkan);

  useEffect(() => {
    if (!aktif) return;
    // Pembaca layar membaca yang DIFOKUS; di tombol itu tombolnya, bukan bungkusnya.
    const el = 'jelasTombol' in aktif.dataset ? aktif.querySelector<HTMLElement>('button, input') || aktif : aktif;
    el.setAttribute('aria-describedby', ID);
    // Penandanya bisa hilang selagi popup terbuka (pindah tab, data dimuat ulang).
    const pantau = new MutationObserver(() => { if (!aktif.isConnected) setAktif(null); });
    pantau.observe(document.body, { childList: true, subtree: true });
    return () => { pantau.disconnect(); el.removeAttribute('aria-describedby'); };
  }, [aktif]);

  const letakkanRef = useRef(letakkan);
  useEffect(() => { letakkanRef.current = letakkan; });

  useEffect(() => {
    let disorot: HTMLElement | null = null;   // di bawah kursor
    let difokus: HTMLElement | null = null;   // dibuka lewat keyboard
    let baruFokus = 0;                        // id bingkai; bukan 0 = fokusnya baru saja pindah
    const tutup = () => { difokus = null; setAktif(null); };

    const sorot = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const x = cari(e);
      if (x === disorot) return;   // Esc tidak boleh dibatalkan geseran kecil di penanda yang sama
      disorot = x;
      setAktif(x || difokus);
    };
    const keluar = () => { disorot = null; setAktif(difokus); };
    const fokus = (e: FocusEvent) => {
      // Klik mouse juga memindahkan fokus; yang dilayani di sini cuma keyboard.
      if (!(e.target instanceof Element) || !e.target.matches(':focus-visible')) return;
      difokus = cari(e);
      // Kejadian scroll dikirim SEBELUM requestAnimationFrame di bingkai yang
      // sama, jadi guliran akibat perpindahan fokus pasti masih kena tanda ini.
      cancelAnimationFrame(baruFokus);
      baruFokus = requestAnimationFrame(() => { baruFokus = 0; });
      setAktif(difokus);
    };
    const lepas = () => { difokus = null; setAktif(disorot); };
    const tekan = (e: PointerEvent) => { if (!cari(e)) tutup(); };
    const klik = (e: MouseEvent) => {
      const x = cari(e);
      // detail 0 = Enter/Spasi: popupnya sudah terbuka karena fokus.
      if (x && 'jelasTombol' in x.dataset) { if (e.detail) tutup(); } else setAktif(x);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !document.getElementById(ID)) return;
      e.stopPropagation();
      tutup();
    };
    const gulir = () => {
      // Tab ke kolom di luar layar membuat tabelnya menggulir sendiri. Itu bukan
      // pengguna yang menggulir, jadi popupnya ikut pindah, bukan tertutup.
      if (difokus && baruFokus) letakkanRef.current();
      else tutup();
    };
    const d = document, akar = d.documentElement;
    d.addEventListener('pointerover', sorot);
    akar.addEventListener('pointerleave', keluar);
    d.addEventListener('focusin', fokus);
    d.addEventListener('focusout', lepas);
    // Fase capture: penanda di dalam baris yang bisa diklik menghentikan kliknya.
    d.addEventListener('pointerdown', tekan, true);
    d.addEventListener('click', klik, true);
    d.addEventListener('keydown', esc, true);
    window.addEventListener('scroll', gulir, true);
    window.addEventListener('resize', tutup);
    return () => {
      cancelAnimationFrame(baruFokus);
      d.removeEventListener('pointerover', sorot);
      akar.removeEventListener('pointerleave', keluar);
      d.removeEventListener('focusin', fokus);
      d.removeEventListener('focusout', lepas);
      d.removeEventListener('pointerdown', tekan, true);
      d.removeEventListener('click', klik, true);
      d.removeEventListener('keydown', esc, true);
      window.removeEventListener('scroll', gulir, true);
      window.removeEventListener('resize', tutup);
    };
  }, []);

  if (!aktif) return null;
  const butir = (aktif.dataset.jelas || '').split(' ').map(k => teksTitik(k, suntingan)).filter(x => !!x);
  if (!butir.length) return null;
  // Di body, bukan di dalam tabel: supaya tidak terpotong wadah yang menggulir.
  return createPortal(
    <div id={ID} role="tooltip" ref={kotak} className="cc-popup">
      {butir.map(x => (
        <p key={x.kunci}><b>{x.nama.replace(/^(Kotak|Tombol): /, '')}</b>{x.apa} {x.kapan}</p>
      ))}
      {aktif.dataset.jelasRinci && <p className="rinci">{aktif.dataset.jelasRinci}</p>}
    </div>, document.body);
}
