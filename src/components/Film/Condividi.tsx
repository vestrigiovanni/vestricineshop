'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Share } from 'lucide-react';

/**
 * Manda il link di un film o di una sua proiezione. Sul telefono apre il foglio
 * di condivisione (WhatsApp compreso), sul computer copia l'indirizzo.
 */
export default function Condividi({ percorso, titolo, etichetta, className, conTesto = false }: {
  percorso: string; titolo: string; etichetta: string; className: string; conTesto?: boolean;
}) {
  const [fatto, setFatto] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const manda = async () => {
    const url = new URL(percorso, location.origin).href;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ title: titolo, url }); return; } catch (err) {
        // Chi chiude il foglio senza scegliere ha già deciso: niente copia di nascosto.
        if ((err as Error).name === 'AbortError') return;
      }
    }
    try { await navigator.clipboard.writeText(url); } catch { window.prompt('Copia il link', url); return; }
    setFatto(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setFatto(false), 2000);
  };
  return (
    <button type="button" className={className} onClick={manda} aria-label={fatto ? 'Link copiato' : etichetta} title={etichetta} data-fatto={fatto ? '' : undefined}>
      {fatto ? <Check size={19} strokeWidth={2.2} aria-hidden /> : <Share size={19} strokeWidth={1.9} aria-hidden />}
      {conTesto && <span>{fatto ? 'Link copiato' : 'Condividi'}</span>}
      <span role="status" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>{fatto ? 'Link copiato' : ''}</span>
    </button>
  );
}
