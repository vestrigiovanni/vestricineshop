'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { prefersMotion } from './shared';

/**
 * Il trailer muto che va in sottofondo: lo usano la home e la pagina del film.
 * Parte da solo appena la pagina ha finito di caricarsi, lontano da dove si
 * guarda, così chi ci arriva lo trova già avviato ("il trailer va fatto partire
 * appena l'utente si collega sul sito", 26 ottobre 2026).
 *
 * Restituisce quello che serve per disegnarlo: `acceso` (l'iframe si può
 * montare), `va` (il video sta davvero andando, il fermo immagine può sparire),
 * gli attributi dell'iframe e `comanda` per parlargli.
 */
export function useTrailerMuto(root: RefObject<HTMLElement | null>, trailerKey: string) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [acceso, setAcceso] = useState(false);
  const [va, setVa] = useState(false);
  // Il trailer si accende quando la pagina ha finito di caricarsi (e il browser ha
  // un momento libero): l'apertura arriva prima, poi parte il video, lontano.
  useEffect(() => {
    // Senza movimento niente video che parte da solo: resta il fotogramma, e il trailer a richiesta.
    if (!trailerKey || !prefersMotion()) return;
    let timer = 0;
    const accendi = () => { timer = window.setTimeout(() => setAcceso(true), 1200); };
    if (document.readyState === 'complete') accendi();
    else addEventListener('load', accendi, { once: true });
    return () => { removeEventListener('load', accendi); clearTimeout(timer); };
  }, [trailerKey]);

  // L'orologio del trailer: dove sarebbe se fosse andato sempre da quando è partito.
  // Alcuni browser fermano i video muti fuori schermo; arrivando, lo si rimette in pari.
  const orologio = useRef({ partito: 0, tempo: 0, durata: 0, stato: -1, muto: true });
  useEffect(() => {
    if (!acceso) return;
    const ascolta = (e: MessageEvent) => {
      try {
        if (!/youtube(-nocookie)?\.com$/.test(new URL(e.origin).hostname)) return;
        const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        const info = d?.info;
        if (!info) return;
        const o = orologio.current;
        if (typeof info.currentTime === 'number') o.tempo = info.currentTime;
        if (typeof info.duration === 'number' && info.duration > 0) o.durata = info.duration;
        if (typeof info.playerState === 'number') o.stato = info.playerState;
        if (typeof info.muted === 'boolean') o.muto = info.muted;
        // Il fondale resta finché YouTube non dice che il video sta davvero andando
        // (playerState 1): se l'autoplay è bloccato si vede il fotogramma, non il nero.
        if (info.playerState === 1 && !o.partito) {
          o.partito = performance.now() - o.tempo * 1000;
          setVa(true);
        }
      } catch { /* messaggi d'altro tipo */ }
    };
    window.addEventListener('message', ascolta);
    return () => window.removeEventListener('message', ascolta);
  }, [acceso]);

  const comanda = useCallback((func: string, args: unknown[] = []) => {
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
  }, []);

  useEffect(() => {
    const el = root.current;
    if (!el || !acceso) return;
    const io = new IntersectionObserver(entries => {
      // L'ultima voce: in uno scorrimento veloce ne arrivano più d'una.
      if (!entries[entries.length - 1].isIntersecting) return;
      const o = orologio.current;
      comanda('playVideo');
      if (!o.partito || !o.durata) return;
      const dovrebbe = ((performance.now() - o.partito) / 1000) % o.durata;
      if (Math.abs(dovrebbe - o.tempo) > 4) comanda('seekTo', [dovrebbe, true]);
    }, { rootMargin: '100% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [acceso, root, comanda]);

  const iframe = {
    ref: frame,
    onLoad: () => frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: trailerKey }), '*'),
    src: `https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&mute=1&controls=0&loop=1&playlist=${trailerKey}&playsinline=1&modestbranding=1&rel=0&iv_load_policy=3&disablekb=1&enablejsapi=1`,
    allow: 'autoplay; encrypted-media',
    tabIndex: -1,
  };
  return { acceso, va, iframe, comanda, orologio };
}
