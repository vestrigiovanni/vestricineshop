import type { CSSProperties } from 'react';
import s from './Capodanno.module.css';
import { RICCIOLO, TESTO } from './tracciati';

/**
 * «La bola negra» come sul manifesto: la L ha un'asta lunghissima, con un
 * occhiello in cima, e la coda della scritta esce dallo schermo. L'asta è un
 * filo a parte: ci sta infilata la palla.
 */
export function Scritta({ className = '' }: { className?: string }) {
  return (
    <svg className={`${s.scritta} ${className}`} viewBox="0 0 1000 270" role="img" aria-label="La bola negra">
      <path d={TESTO} fillRule="evenodd" fill="currentColor" />
    </svg>
  );
}

export function Occhiello({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return <svg className={className} style={style} viewBox="20 0 80 95.4" aria-hidden="true"><path d={RICCIOLO} fillRule="evenodd" fill="currentColor" /></svg>;
}
