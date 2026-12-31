'use client';

import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import Numero, { larghezza } from './Numero';
import { accendi, rintocco, spegni } from './campana';
import { spara } from './fuochi';
import { RINTOCCHI } from './notte';
import s from './Capodanno.module.css';

/**
 * Dodici rintocchi, dodici numeri di stanotte: un quadrante di dodici palle, e
 * scorrendo se ne accende una alla volta. L'ultimo numero è zero, cioè la palla,
 * e partono i fuochi. La campana suona solo se la si accende.
 */
export default function Rintocchi({ meno, fermo }: { meno: boolean; fermo: RefObject<boolean> }) {
  const giro = useRef<HTMLDivElement>(null), fuochi = useRef<HTMLCanvasElement>(null);
  const [n, setN] = useState(1);
  const [suona, setSuona] = useState(false);

  useEffect(() => {
    if (meno) return;
    let raf = 0;
    const conta = () => {
      raf = 0;
      const el = giro.current;
      if (!el || fermo.current) return;
      const r = el.getBoundingClientRect(), vh = (el.firstElementChild as HTMLElement).offsetHeight;
      setN(Math.min(12, Math.max(1, Math.floor(-r.top / Math.max(1, r.height - vh) * 12.4) + 1)));
    };
    const chiedi = () => { if (!raf) raf = requestAnimationFrame(conta); };
    chiedi();
    addEventListener('scroll', chiedi, { passive: true });
    return () => { removeEventListener('scroll', chiedi); cancelAnimationFrame(raf); };
  }, [meno, fermo]);

  const prima = useRef(1);
  useEffect(() => {
    if (prima.current === n) return;
    prima.current = n;
    if (suona) rintocco(n === 12 ? 1 : 0.8);
    if (n === 12 && fuochi.current) return spara(fuochi.current);
  }, [n, suona]);

  const campana = async () => {
    if (suona) { spegni(); setSuona(false); return; }
    if (await accendi()) { setSuona(true); rintocco(); }
  };

  return (
    <section className={s.rintocchi} data-tinta="#050308" aria-labelledby="rintocchi">
      <div className={s.mare}>
        <picture>
          <source media="(max-width: 700px)" srcSet="/capodanno/fuochi-telefono.webp" />
          <img src="/capodanno/fuochi.webp" width={2000} height={1125} loading="lazy" alt="Un fotogramma del film: uomini in mare di notte sotto i fuochi d’artificio" />
        </picture>
        <div>
          <h2 id="rintocchi">Dodici rintocchi, dodici numeri di stanotte</h2>
          <button type="button" className={s.campana} onClick={campana} aria-pressed={suona}>{suona ? 'Spegni la campana' : 'Accendi la campana'}</button>
        </div>
      </div>
      <div className={s.giro} data-tinta="#12343f" ref={giro} data-fermo={meno ? '' : undefined}>
        <div className={s.quadrante}>
          <canvas ref={fuochi} className={s.cielo} aria-hidden="true" />
          <div className={s.ruota}>
            {RINTOCCHI.map((_, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- già della misura giusta
              <img key={i} src="/capodanno/palla-notte-p.webp" width={260} height={260} loading="lazy" alt="" draggable={false} data-stato={i + 1 === n ? 'ora' : i + 1 < n ? 'fatto' : undefined} style={{ '--g': `${(i + 1) * 30}deg` } as CSSProperties} />
            ))}
            <ol>
              {RINTOCCHI.map((r, i) => (
                <li key={r.n} data-ora={i + 1 === n ? '' : undefined}>
                  <Numero n={r.n} detto={r.detto} palla={r.n === '0' ? 'palla-notte' : 'palla-notte-p'} style={{ '--larga': larghezza(r.n) } as CSSProperties} />
                  <p>{r.testo}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
