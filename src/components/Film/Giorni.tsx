'use client';

import { useRef, type MouseEvent } from 'react';
import { motion, useTransform } from 'motion/react';
import RatingBadge from '@/components/RatingBadge';
import { linkFilm } from '@/utils/linkFilm';
import type { Film, Show } from '../Home/metadati';
import { ora } from '../Home/metadati';
import { prefersMotion } from '../Home/shared';
import base from '../Home/Home.module.css';
import { eta, formato, nomeSala, parlato, postiLiberi, sottotitoli, type GiornoInSala } from './dati';
import { useTratto } from './scorrimento';
import s from './Giorni.module.css';

interface Props {
  film: Film;
  giorni: GiornoInSala[];
  sceltoId: number | null;
  onScegli: (show: Show) => void;
  spento: boolean;
}

/** Da quanti giorni in su serve la striscia per saltare al giorno che si vuole. */
const TANTI = 5;

/**
 * Tutti i giorni e gli orari del film. Ogni orario è un link vero alla sua
 * proiezione: con un clic la si sceglie restando qui, ma si può anche aprirla
 * in un'altra scheda o copiarne l'indirizzo.
 */
export default function Giorni({ film, giorni, sceltoId, onScegli, spento }: Props) {
  if (!giorni.length) return null;
  const vai = (e: MouseEvent, chiave: string) => {
    e.preventDefault();
    const el = document.getElementById(`giorno-${chiave}`);
    if (!el) return;
    // `offsetTop`: il giorno più in basso è ancora spostato in giù, in attesa di salire.
    let top = -128;
    for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) top += n.offsetTop;
    window.scrollTo({ top, behavior: prefersMotion() ? 'smooth' : 'auto' });
  };
  return (
    <section className={s.giorni} aria-labelledby="giorni-titolo">
      <h2 id="giorni-titolo" className={base.nascosto}>Giorni e orari</h2>
      {giorni.length >= TANTI && (
        <Sale spento={spento} className={s.strisciaFuori}>
          <nav className={s.striscia} aria-label="Vai a un giorno">
            {giorni.map(g => (
              <a key={g.chiave} href={`#giorno-${g.chiave}`} className={s.tappa} onClick={e => vai(e, g.chiave)}
                data-scelto={g.spettacoli.some(x => x.id === sceltoId) ? '' : undefined}
                data-esaurito={g.spettacoli.every(x => postiLiberi(x).stato === 'esaurito') ? '' : undefined}>
                <span>{g.breve.settimana}</span>
                <strong>{g.breve.numero}</strong>
                <span>{g.breve.mese}</span>
              </a>
            ))}
          </nav>
        </Sale>
      )}
      <ol className={s.elenco}>
        {giorni.map(g => (
          <Sale key={g.chiave} come="li" spento={spento} className={s.giorno} id={`giorno-${g.chiave}`}>
            <h3 className={s.data}><span>{g.nome}</span> <span className={s.dataSotto}>{g.data}</span></h3>
            <ul className={s.orari}>
              {g.spettacoli.map(show => (
                <li key={show.id}><Orario film={film} show={show} scelto={show.id === sceltoId} onScegli={onScegli} /></li>
              ))}
            </ul>
          </Sale>
        ))}
      </ol>
    </section>
  );
}

// A pagina ferma non si vede niente: anche il primo giorno aspetta il primo scorrimento.
const ENTRA = (top: number, _h: number, vh: number): [number, number] => [Math.max(0, top - vh * 0.99), top - vh * 0.7];

/** Un blocco che sale e si accende con lo scorrimento, e torna giù se si torna su. */
function Sale({ come = 'div', spento, className, id, children }: { come?: 'div' | 'li'; spento: boolean; className?: string; id?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const p = useTratto(ref, ENTRA);
  const opacity = useTransform(p, [0, 0.85], [0, 1]);
  const y = useTransform(p, v => (1 - v) * (1 - v) * 84);
  const Tag = come === 'li' ? motion.li : motion.div;
  return <Tag ref={ref as never} id={id} className={className} style={spento ? undefined : { opacity, y }}>{children}</Tag>;
}

function Orario({ film, show, scelto, onScegli }: { film: Film; show: Show; scelto: boolean; onScegli: (s: Show) => void }) {
  const posti = postiLiberi(show), anni = eta(film), sub = sottotitoli(show);
  const link = linkFilm(film, show.id);
  const clic = (e: MouseEvent) => {
    // Con ⌘, Ctrl o Maiusc resta un link: si apre in un'altra scheda. E una sera
    // con una pagina tutta sua si apre lì.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !link.startsWith('/film/')) return;
    e.preventDefault();
    onScegli(show);
  };
  return (
    <a href={link} className={s.orario} onClick={clic} aria-current={scelto ? 'true' : undefined} data-stato={posti.stato} draggable={false}>
      {scelto && <motion.span aria-hidden layoutId="proiezione-scelta" className={s.anello} transition={{ type: 'spring', stiffness: 380, damping: 34 }} />}
      <time dateTime={show.date} className={s.ora}>{ora(show)}</time>
      <span className={s.specifiche}>
        {nomeSala(show) && <span className={s.sala}>{nomeSala(show)}</span>}
        <span className={s.versione}>
          {parlato(show) && <span>{parlato(show)}</span>}
          {sub && <span>{sub}</span>}
          {formato(show).map(f => <span key={f.nome} className={s.bollino} title={f.spiega || undefined}>{f.nome}</span>)}
        </span>
      </span>
      <span className={s.eta}><RatingBadge rating={anni.sigla} size="sm" /><span className={base.nascosto}>{anni.frase}</span></span>
      <span className={s.posti}>
        <Poltrone liberi={posti.liberi} tutti={posti.tutti} />
        <span>{posti.frase}</span>
      </span>
    </a>
  );
}

/** Le poltrone della sala, accese quelle libere. Solo se sono poche: di più non si contano a occhio. */
export function Poltrone({ liberi, tutti }: { liberi: number | null; tutti: number | null }) {
  if (liberi === null || !tutti || tutti > 12) return null;
  return (
    <span className={s.poltrone} aria-hidden>
      {Array.from({ length: tutti }, (_, i) => (
        <svg key={i} viewBox="0 0 18 18" data-libera={i < liberi ? '' : undefined}>
          <path d="M5.2 1.5h7.6A2.2 2.2 0 0 1 15 3.7v4.1a2.6 2.6 0 0 0-1.7 2.4v.6H4.7v-.6A2.6 2.6 0 0 0 3 7.8V3.7a2.2 2.2 0 0 1 2.2-2.2Z" />
          <path d="M1.9 8.6c.9 0 1.6.7 1.6 1.6V12h11v-1.8a1.6 1.6 0 1 1 3.2 0v3.6a1.7 1.7 0 0 1-1.7 1.7H2a1.7 1.7 0 0 1-1.7-1.7v-3.6c0-.9.7-1.6 1.6-1.6Z" />
        </svg>
      ))}
    </span>
  );
}
