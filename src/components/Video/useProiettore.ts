'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { PERMESSI, indirizzo, proiettore, type Opzioni, type Proiettore } from './proiettore';

interface Scelte extends Pick<Opzioni, 'inizio' | 'coda' | 'giro' | 'suFine'> {
  /** Nessuno dei trailer si vede: resta la foto. */
  suNiente?: () => void;
}

/**
 * Il proiettore dentro a un componente. Si danno i trailer in ordine: se uno
 * fuori da YouTube non si vede passa al prossimo, da solo; se si pianta riprova
 * una volta. `acceso` dice quando il video si può far vedere: la dissolvenza la
 * fa chi lo usa, sopra alla sua foto.
 */
export function useProiettore(chiavi: string[], scelte: Scelte) {
  const [giro, setGiro] = useState({ quale: 0, volta: 0 });
  const [acceso, setAcceso] = useState(false);
  const [va, setVa] = useState(false);
  const lettore = useRef<Proiettore | null>(null);
  const attuali = useRef(scelte);
  useEffect(() => { attuali.current = scelte; });
  const { inizio = 0, coda = 0, giro: torna = false } = scelte;
  const quanti = chiavi.length;

  const ref = useCallback((el: HTMLIFrameElement | null) => {
    if (!el) return;
    const p = proiettore(el, {
      inizio, coda, giro: torna,
      suAcceso: setAcceso,
      suVa: () => setVa(true),
      suFine: () => attuali.current.suFine?.(),
      suGuasto: perche => {
        setVa(false);
        if (perche === 'piantato' && giro.volta === 0) setGiro({ quale: giro.quale, volta: 1 });
        else if (giro.quale + 1 < quanti) setGiro({ quale: giro.quale + 1, volta: 0 });
        else attuali.current.suNiente?.();
      },
    });
    lettore.current = p;
    return () => { p.chiudi(); lettore.current = null; setVa(false); };
  }, [inizio, coda, torna, giro, quanti]);

  const chiave = chiavi[giro.quale] ?? '';
  return {
    acceso, va, lettore,
    /** A che trailer si è arrivati: ognuno ha le sue bande nere. */
    quale: giro.quale,
    /** Cambiando trailer l'iframe rinasce: cambiargli l'indirizzo aggiungerebbe una tappa al tasto indietro. */
    chiaveReact: `${chiave}-${giro.volta}`,
    iframe: { ref, src: indirizzo(chiave, inizio), allow: PERMESSI, tabIndex: -1 },
  };
}
