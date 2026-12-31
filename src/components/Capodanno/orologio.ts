'use client';

import { useSyncExternalStore } from 'react';

/**
 * L'orologio della pagina: un battito al secondo, uguale per tutti. Chi lo
 * ascolta si ridisegna solo quando cambia quello che gli serve (i secondi, o la
 * fase della notte). Nell'HTML del server vale l'istante del server.
 */
let scarto = 0;
const chi = new Set<() => void>();
let sveglia: ReturnType<typeof setTimeout> | null = null;

export const adesso = () => Date.now() + scarto;

function batti() {
  chi.forEach(f => f());
  sveglia = chi.size ? setTimeout(batti, 1000 - (adesso() % 1000) + 4) : null;
}

/** Per le prove: da ora in poi è quest'ora di stanotte. */
export function metti(ora: number) { scarto = ora - Date.now(); chi.forEach(f => f()); }

function ascolta(f: () => void) {
  chi.add(f);
  if (!sveglia) sveglia = setTimeout(batti, 1000 - (adesso() % 1000) + 4);
  // Il telefono addormentato ferma i battiti: al risveglio si guarda subito che ore sono.
  document.addEventListener('visibilitychange', f);
  return () => {
    chi.delete(f);
    document.removeEventListener('visibilitychange', f);
    if (!chi.size && sveglia) { clearTimeout(sveglia); sveglia = null; }
  };
}

/** Un valore letto dall'orologio: deve essere un numero, un testo o un sì/no, così si ridisegna solo se cambia. */
export const useOrologio = <T extends string | number | boolean | null>(leggi: (ora: number) => T, server: number): T =>
  useSyncExternalStore(ascolta, () => leggi(adesso()), () => leggi(server));
