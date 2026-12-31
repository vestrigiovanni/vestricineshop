'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Numero from './Numero';
import { accendi, rintocco } from './campana';
import { spara } from './fuochi';
import { DISCESA, MEZZANOTTE, RINTOCCO, mezzanotte } from './notte';
import { adesso, useOrologio } from './orologio';
import s from './Capodanno.module.css';

/**
 * La mezzanotte dal vivo, per chi ha la pagina aperta in quel momento: al 2026
 * manca lo zero, la palla scende lungo l'asta per trentacinque secondi e ci cade
 * dentro quando comincia il 2027. Poi dodici rintocchi, uno ogni tre secondi, e
 * a ogni rintocco un fuoco.
 */
export default function Mezzanotte({ server }: { server: number }) {
  // Una stringa sola, così si ridisegna quando cambia il momento e non ogni secondo per niente.
  const momento = useOrologio(o => { const m = mezzanotte(o); return !m ? '' : m.scena === 'discesa' ? `d${Math.ceil((MEZZANOTTE - o) / 1000)}` : m.scena === 'rintocco' ? `r${m.n}` : 'a'; }, server);
  const [chiusa, setChiusa] = useState(false);
  if (!momento || chiusa) return null;
  return <Scena momento={momento} onChiudi={() => setChiusa(true)} />;
}

function Scena({ momento, onChiudi }: { momento: string; onChiudi: () => void }) {
  const scena = useRef<HTMLDivElement>(null), cielo = useRef<HTMLCanvasElement>(null);
  const [suona, setSuona] = useState(false);
  // Chi apre la pagina a metà discesa trova la palla a metà asta.
  const [scesa] = useState(() => Math.max(0, adesso() - (MEZZANOTTE - DISCESA)));
  const passata = momento[0] !== 'd', n = momento[0] === 'r' ? Number(momento.slice(1)) : passata ? 12 : 0;

  useEffect(() => {
    if (!passata || !cielo.current) return;
    // Due fuochi a rintocco, e altri sei per gli auguri.
    const fatti = Math.min(24, Math.floor((adesso() - MEZZANOTTE) / RINTOCCO * 2));
    return spara(cielo.current, { scoppi: 30 - fatti, quanti: 84, ogni: RINTOCCO / 2000 });
  }, [passata]);
  useEffect(() => { if (n && momento !== 'a' && suona) rintocco(); }, [n, momento, suona]);
  useEffect(() => {
    const esci = (e: KeyboardEvent) => { if (e.key === 'Escape') onChiudi(); };
    scena.current?.focus({ preventScroll: true });
    addEventListener('keydown', esci);
    return () => removeEventListener('keydown', esci);
  }, [onChiudi]);

  return (
    <div ref={scena} tabIndex={-1} className={s.scoccare} role="dialog" aria-modal="true" aria-label="Mezzanotte" data-passata={passata ? '' : undefined} data-auguri={momento === 'a' ? '' : undefined} style={{ '--scesa': `-${scesa}ms`, '--discesa': `${DISCESA}ms` } as CSSProperties}>
      <canvas ref={cielo} className={s.cielo} aria-hidden="true" />
      <span className={s.stelo} aria-hidden="true" />
      <div className={s.annata}><Numero n={passata ? '2027' : '2026'} palla="palla-notte" senzaZero={passata ? undefined : 1} grande /></div>
      {/* eslint-disable-next-line @next/next/no-img-element -- già della misura giusta */}
      {!passata && <img className={s.calata} src="/capodanno/palla-notte.webp" width={760} height={760} alt="" />}
      <p className={s.detta} role="status">{momento === 'a' ? 'Buon anno' : passata ? 'È il 2027' : Number(momento.slice(1)) === 1 ? 'Manca un secondo al 2027' : `Mancano ${momento.slice(1)} secondi al 2027`}</p>
      <div className={s.chicchi} aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <i key={i} data-mangiato={i < n ? '' : undefined} />)}</div>
      <div className={s.comandi}>
        {!suona && <button type="button" onClick={async () => setSuona(await accendi())}>Accendi la campana</button>}
        <button type="button" onClick={onChiudi}>Torna alla pagina</button>
      </div>
    </div>
  );
}
