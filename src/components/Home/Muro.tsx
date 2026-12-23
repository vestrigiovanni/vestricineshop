'use client';

import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { linkFilm } from '@/utils/linkFilm';
import { COLONNE, filmDellaSera, mosaico, perFilm } from './cartellone';
import type { Giorno, Slot } from './programma';
import { Posti } from './Dati';
import { useStanze, varDi } from './Luce';
import { divieto, divietoEsteso, durata, lingua, tecnica, unisci } from './metadati';
import { Film, Prenota, giornoDi, img, ora, prefersMotion, vaiA } from './shared';
import base from './Home.module.css';
import s from './Muro.module.css';

/** Quanto resta fermo il muro intero prima di aprirsi da solo sul primo giorno, la prima volta. */
const APRE = 2600;

/**
 * Il muro: tutte le locandine, una volta sola. Scelto un giorno, i suoi film
 * vengono avanti (quello della sera più grande) e gli altri si mettono in fila
 * sotto, piccoli.
 *
 * Il posto di ogni locandina lo decide il CSS: qui si disegna una griglia di
 * posti vuoti (`data-posto`) e si portano le locandine sopra ai loro posti, con
 * una trasformazione sola. Si misura quando cambia il giorno o la larghezza,
 * mai mentre si scorre.
 */
export default function Muro({ film, giorni, now, onSpettacolo }: { film: Slot<Film>[]; giorni: Giorno<Film>[]; now: Date; onSpettacolo: (id: number) => void }) {
  const { stanze } = useStanze();
  const router = useRouter();
  const [scelto, setScelto] = useState(-1);
  const [montato, setMontato] = useState(false);
  const [largo, setLargo] = useState(0);
  const palco = useRef<HTMLDivElement>(null);
  const ultimoLargo = useRef(0);
  const toccato = useRef(false);

  const muri = useMemo(() => {
    const pesi = film.map(x => x.movie.subevents.filter(e => new Date(e.date) >= now).length);
    return { telefono: mosaico(pesi, COLONNE.telefono), tavoletta: mosaico(pesi, COLONNE.tavoletta), schermo: mosaico(pesi, COLONNE.schermo) };
  }, [film, now]);

  const giorno = giorni[scelto];
  const voci = useMemo(() => (giorno ? perFilm(giorno.slots) : []), [giorno]);
  const sera = useMemo(() => filmDellaSera(voci, ora), [voci]);
  const davanti = new Set(voci.map(v => v.movie.id));

  useEffect(() => {
    const el = palco.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setLargo(el.clientWidth));
    ro.observe(el);
    // Le locandine salgono al loro posto quando il muro arriva in vista, una volta.
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setMontato(true); io.disconnect(); } }, { rootMargin: '0px 0px -30% 0px' });
    io.observe(el);
    return () => { ro.disconnect(); io.disconnect(); };
  }, []);

  // Poi il muro si apre da solo sul primo giorno: così si capisce che si muove. Solo se nessuno l'ha
  // toccato e se è ancora sotto gli occhi: a chi è già sceso, la pagina salterebbe sotto le dita.
  useEffect(() => {
    if (!montato || !prefersMotion()) return;
    const t = window.setTimeout(() => {
      const y = palco.current?.getBoundingClientRect().top ?? -1;
      if (!toccato.current && y >= 0 && y < innerHeight) setScelto(0);
    }, APRE);
    return () => clearTimeout(t);
  }, [montato]);

  useLayoutEffect(() => {
    const el = palco.current;
    if (!el || !largo) return;
    // Cambiata la larghezza non si anima niente: ognuna è già dove deve stare.
    const fermo = ultimoLargo.current !== largo;
    ultimoLargo.current = largo;
    const origine = el.getBoundingClientRect();
    const posti = new Map([...el.querySelectorAll<HTMLElement>('[data-posto]')].map(p => [p.dataset.posto, p.getBoundingClientRect()]));
    const tessere = [...el.querySelectorAll<HTMLElement>('[data-tessera]')];
    const larga = tessere[0]?.offsetWidth || 1;
    if (fermo) el.dataset.fermo = '';
    tessere.forEach((t, i) => {
      const r = posti.get(t.dataset.tessera);
      if (!r) return;
      const y = r.top - origine.top + (montato ? 0 : 120);
      t.style.setProperty('--ritardo', `${i * 14}ms`);
      t.style.transform = `translate3d(${(r.left - origine.left).toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${(r.width / larga).toFixed(4)})`;
    });
    if (fermo) { void el.offsetWidth; delete el.dataset.fermo; }
  }, [scelto, largo, montato, muri]);

  const scegli = (i: number) => {
    toccato.current = true;
    setScelto(i);
    // Dal telefono si sceglie il giorno anche a metà della lista: si riparte dall'alto.
    if (palco.current && palco.current.getBoundingClientRect().top < 0) vaiA('[data-muro]', 0);
  };

  const tocca = (x: Slot<Film>) => {
    toccato.current = true;
    const v = voci.find(y => y.movie.id === x.movie.id);
    if (v) { router.push(linkFilm(x.movie, (v.shows.find(e => !e.isSoldOut) || v.shows[0]).id)); return; }
    const i = giorni.findIndex(g => g.slots.some(y => y.movie.id === x.movie.id));
    if (i >= 0) { scegli(i); return; }
    // Il film arriva dopo: si scende da lui, dove sta.
    onSpettacolo(x.show.id);
    vaiA(`[data-programma-film="${x.movie.id}"]`, innerHeight * 0.4);
  };

  const luce = sera ? String(sera.movie.id) : 'tutti';
  return (
    <div className={s.muro} data-muro data-luce={luce}>
      <div className={s.giorni} role="group" aria-label="Scegli il giorno">
        <button type="button" className={s.scelta} aria-pressed={scelto < 0} onClick={() => scegli(-1)}><small>Tutti</small><b>{film.length === 1 ? 'Un film' : `${film.length} film`}</b></button>
        {giorni.map((g, i) => {
          const [parola, numero, mese] = giornoDi(g.slots[0].show.date, now).split(' ');
          return (
            <button key={g.dayKey} type="button" className={s.scelta} aria-pressed={i === scelto} onClick={() => scegli(i)}>
              <small>{parola}</small><b>{numero ? `${numero} ${mese}` : Number(g.dayKey.slice(8))}</b>
            </button>
          );
        })}
      </div>

      <div ref={palco} className={s.palco} data-montato={montato ? '' : undefined}>
        {!giorno ? (
          <div className={s.mosaico} aria-hidden style={{ '--ct': muri.telefono.colonne, '--cm': muri.tavoletta.colonne, '--cs': muri.schermo.colonne } as CSSProperties}>
            {film.map((x, i) => {
              const [t, m, g] = [muri.telefono.caselle[i], muri.tavoletta.caselle[i], muri.schermo.caselle[i]];
              const area = (q: typeof t) => `${q.r} / ${q.c} / span ${q.lato} / span ${q.lato}`;
              return <span key={x.movie.id} className={s.posto} data-posto={x.movie.id} style={{ '--at': area(t), '--am': area(m), '--as': area(g) } as CSSProperties} />;
            })}
          </div>
        ) : (
          <Fragment key={giorno.dayKey}>
            <ul className={s.giornata} style={{ '--n': voci.length, '--colonne': voci.map(v => (v === sera ? '1.4fr' : '1fr')).join(' ') } as CSSProperties} aria-label={`I film di ${giornoDi(giorno.slots[0].show.date, now).toLowerCase()}`}>
              {voci.map((v, i) => {
                const vietato = divieto(v.movie), solo = v.shows.length === 1;
                return (
                  <li key={v.movie.id} className={s.voce} data-sera={v === sera ? '' : undefined} style={{ ...varDi(stanze[v.movie.id]), '--i': i, '--c': i + 1 } as CSSProperties}>
                    <div className={s.sopra}>
                      <p className={s.ore}>{v.shows.map(e => <time key={e.id} dateTime={e.date}>{ora(e)}</time>)}</p>
                      <span className={s.posto} data-posto={v.movie.id} />
                    </div>
                    <div className={s.sotto}>
                      <h3 className={s.nome}>{v.movie.title}</h3>
                      <p className={s.dati}>
                        {v.movie.director}<br />
                        {unisci([durata(v.movie.runtime).replace(/ /g, '\u00a0'), lingua(v.shows[0]), ...tecnica(v.shows[0])])}
                        {vietato && <> <abbr className={base.divieto} title={divietoEsteso(v.movie)}>{vietato}</abbr></>}
                      </p>
                      {v.shows.map(e => (
                        <p key={e.id} className={s.azione}>
                          {!solo && <span>{ora(e)}</span>}
                          <Prenota show={e} film={v.movie} now={now} variante={v === sera && solo ? 'pieno' : 'link'} />
                          {!e.isSoldOut && <Posti show={e} />}
                        </p>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className={s.fila} aria-hidden>
              {film.filter(x => !davanti.has(x.movie.id)).map(x => <span key={x.movie.id} className={s.posto} data-posto={x.movie.id} />)}
            </div>
          </Fragment>
        )}

        {film.map(x => (
          <button
            key={x.movie.id}
            type="button"
            className={s.tessera}
            data-tessera={x.movie.id}
            data-stato={!giorno ? 'muro' : davanti.has(x.movie.id) ? 'davanti' : 'fuori'}
            onClick={() => tocca(x)}
            aria-label={davanti.has(x.movie.id) ? `Prenota ${x.movie.title}` : `${x.movie.title}: vedi quando`}
          >
            {x.movie.poster_path && <Image src={img(x.movie.poster_path, 'w342')} alt="" fill sizes="250px" />}
          </button>
        ))}
      </div>
    </div>
  );
}
