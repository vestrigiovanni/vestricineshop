'use client';

import { useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import Image from 'next/image';
import { DURATA_IGNOTA, arcoOre, minuti } from './cartellone';
import type { Giorno } from './programma';
import { Posti } from './Dati';
import { useStanze, varDi } from './Luce';
import { divieto, divietoEsteso, durata, giornoBreve, lingua, quando, tecnica, unisci } from './metadati';
import { Film, Prenota, giornoDi, img, ora } from './shared';
import base from './Home.module.css';
import s from './Palinsesto.module.css';

const scrivi = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/**
 * Il palinsesto: ogni giorno una striscia, ogni film lungo quanto dura, nella
 * sua luce. Passandoci sopra (o toccandolo) un film si accende con le sue
 * repliche e gli altri si abbassano; sotto, la barra dice che cos'è e porta a
 * Prenota. Sul telefono le ore scendono e i giorni stanno affiancati.
 */
export default function Palinsesto({ titolo, giorni, tutti, now, scelto, onScelto }: {
  titolo: string;
  giorni: Giorno<Film>[];
  /** Il programma intero: la barra dice anche le date che stanno fuori da questi giorni. */
  tutti: Giorno<Film>[];
  now: Date;
  scelto: number | null;
  onScelto: (id: number | null) => void;
}) {
  const { stanze } = useStanze();
  const [sopra, setSopra] = useState<number | null>(null);
  const asse = useRef<HTMLDivElement>(null);
  const lancetta = useRef<HTMLDivElement>(null);
  const slots = useMemo(() => giorni.flatMap(g => g.slots), [giorni]);
  const { da, a } = useMemo(() => arcoOre(slots.map(x => ({ inizio: minuti(ora(x.show)), durata: x.movie.runtime || DURATA_IGNOTA }))), [slots]);
  const tot = a - da;

  // Dal muro può arrivare un film che qui non c'è (sta nei titoli di coda): allora niente è scelto.
  const trova = (id: number | null) => slots.find(x => x.show.id === id);
  const acceso = trova(sopra) ?? trova(scelto);
  const mostrato = acceso ?? slots[0];
  const { movie, show } = mostrato;
  const altre = tutti.flatMap(g => g.slots).filter(x => x.movie.id === movie.id && x.show.id !== show.id && !x.show.isSoldOut);
  const vietato = divieto(movie);

  const muovi = (e: PointerEvent) => {
    const r = asse.current?.getBoundingClientRect(), l = lancetta.current;
    if (e.pointerType !== 'mouse' || !r || !l) return;
    const x = e.clientX - r.left;
    l.style.opacity = x >= 0 && x <= r.width ? '1' : '0';
    l.style.transform = `translate3d(${x}px, 0, 0)`;
    const b = l.firstElementChild;
    if (b) b.textContent = scrivi(Math.round((da + (x / r.width) * tot) / 5) * 5);
  };
  const esci = () => { setSopra(null); if (lancetta.current) lancetta.current.style.opacity = '0'; };

  return (
    <div className={s.palinsesto} data-luce={acceso ? acceso.movie.id : 'tutti'}>
      <h3 className={s.titolo} data-sc-in>{titolo}</h3>
      <div className={s.tabella} data-scelto={acceso ? '' : undefined} onPointerMove={muovi} onPointerLeave={esci}>
        <div ref={asse} className={s.asse} aria-hidden>
          {Array.from({ length: Math.ceil(tot / 120) }, (_, i) => <span key={i} style={{ left: `${(i * 12000) / tot}%` }}>{scrivi(da + i * 120)}</span>)}
          <div ref={lancetta} className={s.lancetta}><b /></div>
        </div>
        <div className={s.giornate}>
          {giorni.map(g => {
            const [parola, numero] = giornoDi(g.slots[0].show.date, now).split(' ');
            return (
              <div key={g.dayKey} className={s.riga}>
                <h4 className={s.giorno}>{parola} <b>{numero ?? Number(g.dayKey.slice(8))}</b></h4>
                <ul className={s.binario} data-sc-in data-sc-stagger="70">
                  {g.slots.map(x => {
                    const lungo = x.movie.runtime || DURATA_IGNOTA;
                    return (
                      <li key={x.show.id} className={s.pezzo} data-programma-film={x.movie.id} style={{ ...varDi(stanze[x.movie.id]), '--da': `${(((minuti(ora(x.show)) - da) / tot) * 100).toFixed(3)}%`, '--per': `${((lungo / tot) * 100).toFixed(3)}%` } as CSSProperties}>
                        <button
                          type="button"
                          className={s.film}
                          data-acceso={acceso?.movie.id === x.movie.id ? '' : undefined}
                          data-stretto={lungo < 80 ? '' : undefined}
                          aria-pressed={scelto === x.show.id}
                          aria-label={`${x.movie.title}, ${quando(x.show, now).toLowerCase()}`}
                          onPointerEnter={e => { if (e.pointerType === 'mouse') setSopra(x.show.id); }}
                          // Un secondo tocco sullo stesso spettacolo riaccende tutti gli altri.
                          onClick={() => { if (scelto === x.show.id) { onScelto(null); setSopra(null); } else onScelto(x.show.id); }}
                        >
                          {(x.movie.backdrop_path || x.movie.poster_path) && <Image src={img(x.movie.backdrop_path || x.movie.poster_path, 'w500')} alt="" fill sizes="240px" />}
                          <span className={s.scritte}>
                            <time dateTime={x.show.date}>{ora(x.show)}</time>
                            <span className={s.nome}>{x.movie.title}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      <div className={s.barra} style={varDi(stanze[movie.id])}>
        <span className={s.quadro}>{(movie.backdrop_path || movie.poster_path) && <Image src={img(movie.backdrop_path || movie.poster_path, 'w300')} alt="" fill sizes="142px" />}</span>
        <div className={s.testo} aria-live="polite">
          <p className={s.quale}>{movie.title}</p>
          <p className={s.riga1}>
            {quando(show, now)}
            {altre.length > 0 && <span>. Anche {altre.slice(0, 2).map(x => `${giornoBreve(x.show.date, now).toLowerCase()} alle ${ora(x.show)}`).join(', ')}{altre.length > 2 && (altre.length === 3 ? ' e un’altra data' : ` e altre ${altre.length - 2} date`)}</span>}
          </p>
          <p className={s.riga2}>
            {unisci([movie.director, durata(movie.runtime), lingua(show), ...tecnica(show)])}
            {vietato && <> <abbr className={base.divieto} title={divietoEsteso(movie)}>{vietato}</abbr></>}
          </p>
        </div>
        {!show.isSoldOut && <Posti show={show} />}
        <Prenota show={show} film={movie} now={now} />
      </div>
    </div>
  );
}
