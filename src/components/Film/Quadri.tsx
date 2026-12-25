'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { img } from '../Home/shared';
import s from './Quadri.module.css';

/** Ogni quanto cambia il fotogramma a tutto schermo (millisecondi). */
const PASSO = 8000;
/** Ogni quanto si rinnova un quadro del mosaico. */
const RINNOVO = 2600;
/** L'ordine in cui i quadri si accendono: sparso, non da sinistra a destra. */
const ORDINE = [2, 5, 0, 3, 6, 1, 4];

/** Quanti quadri fa il mosaico: sette, o quattro se i fotogrammi sono pochi. Con meno resta quello intero. */
export const quantiQuadri = (foto: number) => (foto >= 7 ? 7 : foto >= 4 ? 4 : 0);

/** Il prossimo rinnovo: a turno un quadro prende un fotogramma che adesso non si vede. */
export function rinnova(celle: number[], foto: number, giro: number): number[] {
  if (foto <= celle.length) return celle;
  const quale = ORDINE.filter(i => i < celle.length)[giro % celle.length];
  let nuova = (Math.max(...celle) + 1) % foto;
  while (celle.includes(nuova)) nuova = (nuova + 1) % foto;
  return celle.map((f, i) => (i === quale ? nuova : f));
}

/**
 * I fotogrammi del film dietro alla pagina. Uno intero per volta quando il
 * trailer non c'è o non parte; un mosaico, che si riempie quadro per quadro
 * sopra alle ultime immagini, quando il trailer finisce.
 */
export default function Quadri({ foto, intero, svelto, mosaico, prepara, mosso, onPronto }: {
  foto: string[];
  intero: boolean;
  /** Il fotogramma prende il posto del video che si è fermato: subito, non in dissolvenza. */
  svelto: boolean;
  mosaico: boolean;
  /** Fra poco serve il mosaico: si caricano le immagini. */
  prepara: boolean;
  /** Falso per chi vuole meno movimento: i fotogrammi non cambiano. */
  mosso: boolean;
  /** Il primo fotogramma si vede. */
  onPronto: () => void;
}) {
  const quanti = quantiQuadri(foto.length);
  const [quale, setQuale] = useState(0);
  const [celle, setCelle] = useState(() => Array.from({ length: quanti }, (_, i) => i));

  const scorre = intero && !mosaico && mosso && foto.length > 1;
  useEffect(() => {
    if (!scorre) return;
    const t = setInterval(() => { if (!document.hidden) setQuale(q => (q + 1) % foto.length); }, PASSO);
    return () => clearInterval(t);
  }, [scorre, foto.length]);

  const vive = mosaico && mosso && foto.length > quanti && quanti > 0;
  useEffect(() => {
    if (!vive) return;
    let giro = 0, t = 0;
    const passo = () => { if (!document.hidden) { const g = giro++; setCelle(c => rinnova(c, foto.length, g)); } };
    // Prima si lascia finire l'ingresso.
    const attesa = window.setTimeout(() => { t = window.setInterval(passo, RINNOVO); }, 3200);
    return () => { clearTimeout(attesa); clearInterval(t); };
  }, [vive, foto.length]);

  if (!foto.length) return null;
  return (
    <>
      <div className={s.intero} data-su={intero || (mosaico && !quanti) ? '' : undefined} data-svelto={svelto && !mosaico ? '' : undefined}><Cella src={foto[quale]} sizes="100vw" onPronto={onPronto} /></div>
      {quanti > 0 && (mosaico || prepara) && (
        <div className={s.mosaico} data-su={mosaico ? '' : undefined} data-quanti={quanti}>
          {celle.map((f, i) => (
            <div key={i} className={s.quadro} style={{ '--turno': ORDINE.filter(o => o < quanti).indexOf(i) } as object}>
              <Cella src={foto[f]} sizes={i === 0 || quanti === 4 ? '(max-width: 860px) 100vw, 50vw' : '(max-width: 860px) 60vw, 34vw'} />
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/** Un quadro: quando cambia fotogramma il nuovo sale sopra al vecchio, solo dopo essersi caricato. */
function Cella({ src, sizes, onPronto }: { src: string; sizes: string; onPronto?: () => void }) {
  const [due, setDue] = useState([src]);
  if (due[due.length - 1] !== src) setDue([due[due.length - 1], src]);
  return due.map(f => <Fotogramma key={f} src={f} sizes={sizes} onPronto={onPronto} />);
}

function Fotogramma({ src, sizes, onPronto }: { src: string; sizes: string; onPronto?: () => void }) {
  const [pronto, setPronto] = useState(false);
  return <Image src={img(src, 'original')} alt="" fill sizes={sizes} loading="eager" fetchPriority="low" className={s.foto} data-pronto={pronto ? '' : undefined} onLoad={() => { setPronto(true); onPronto?.(); }} />;
}
