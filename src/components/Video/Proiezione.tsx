'use client';

import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { useProiettore } from './useProiettore';
import s from './Proiezione.module.css';

/** In fondo YouTube mette i video suggeriti: lo schermo si spegne prima (secondi). */
const CODA = 7;
/** Safari lascia accendere l'audio solo mentre si tocca: provarci da soli fermerebbe il video. */
const soloAlTocco = () => typeof window !== 'undefined' && 'GestureEvent' in window;

/**
 * Un trailer con l'audio, senza lettore: la foto del film, l'audio che sale, e
 * quando il video è pulito lo schermo che si accende in dissolvenza. Finisce da
 * solo. L'unico comando è l'audio.
 */
export default function Proiezione({ chiavi, foto, titolo, suFine, className = '' }: {
  chiavi: string[];
  /** L'indirizzo della foto che sta dietro al video. */
  foto: string;
  titolo: string;
  suFine: () => void;
  className?: string;
}) {
  const [niente, setNiente] = useState(!chiavi.length);
  const { iframe, chiaveReact, acceso, va, lettore } = useProiettore(chiavi, { coda: CODA, suFine, suNiente: () => setNiente(true) });
  const [audio, setAudio] = useState(false);
  const [conTasto, setConTasto] = useState(false);
  const provato = useRef(false);

  const cambia = async (su: boolean) => {
    setAudio(su);
    if (!await lettore.current?.audio(su)) setAudio(false);
  };
  // L'audio sale appena il video va, sopra alla foto: come in sala, si sente prima di vedere.
  useEffect(() => {
    if (!va || provato.current) return;
    provato.current = true;
    const t = setTimeout(async () => {
      if (!soloAlTocco()) {
        setAudio(true);
        if (await lettore.current?.audio(true)) { setConTasto(true); return; }
        setAudio(false);
      }
      setConTasto(true);
    }, 0);
    return () => clearTimeout(t);
  }, [va, lettore]);

  return (
    <div className={`${s.schermo} ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- la stessa foto che è già sulla pagina */}
      {foto && <img src={foto} alt="" className={s.foto} />}
      {!niente && (
        <div className={s.video} data-acceso={acceso ? '' : undefined}>
          <iframe key={chiaveReact} {...iframe} title={`Trailer di ${titolo}`} />
        </div>
      )}
      {niente && <p className={s.niente} role="status">Il trailer adesso non si può vedere.</p>}
      {conTasto && !niente && (
        <button type="button" className={s.audio} data-chiama={audio ? undefined : ''} aria-pressed={audio} onClick={() => cambia(!audio)}>
          {audio ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />}
          {audio ? 'Togli l’audio' : 'Accendi l’audio'}
        </button>
      )}
    </div>
  );
}
