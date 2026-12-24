'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { linkFilm } from '@/utils/linkFilm';
import { nextShow, type Slot } from './programma';
import { Cartellino, Palmares, Posti, Quando } from './Dati';
import { useStanze, varDi } from './Luce';
import { leggiOrologio, minutiDi, oraDellaFoto } from './orologio';
import { Film, FilmLogo, Prenota, Show, Vicina, giornoDi, img, ora, prefersMotion } from './shared';
import base from './Home.module.css';
import s from './Oggi.module.css';

/**
 * Atto 2, tutti i film del giorno: l'orologio (23 dicembre 2026, scelto da
 * Giovanni fra tre). A sinistra resta ferma l'ora, grande, con la scaletta e
 * il Prenota del film in vista; a destra i film scorrono uno dopo l'altro,
 * ognuno con l'immagine e i suoi premi in grande. Fra un film e il successivo
 * l'orologio corre con lo scorrimento, e si ferma sull'ora di ogni spettacolo.
 *
 * Sul telefono di fianco non c'è posto, e l'orologio fermo in cima era una
 * piastrella col suo riquadro ("dovrebbe essere una cosa più elegante",
 * Giovanni, 24 dicembre 2026): lì ogni film ha la sua ora, grande, sulla sua
 * foto, e corre mentre la foto sale.
 *
 * Le immagini le muove il browser: qui non si fissa e non si dissolve niente.
 * A ogni passo cambia solo il testo dell'ora; React si ridisegna soltanto
 * quando cambia il film acceso. I conti stanno in `orologio.ts`.
 */
export default function Oggi({ slots, now }: { slots: Slot<Film>[]; now: Date }) {
  const { stanze } = useStanze();
  const atto = useRef<HTMLElement>(null);
  const orologio = useRef<HTMLParagraphElement>(null);
  const [acceso, setAcceso] = useState(0);
  const n = slots.length;
  // Tutti dello stesso giorno? Allora l'atto ha un nome: "Oggi", "Domani".
  const giorni = new Set(slots.map(x => giornoDi(x.show.date, now)));
  const nome = giorni.size === 1 ? [...giorni][0] : 'Subito dopo';
  const orari = slots.map(x => ora(x.show)).join(' ');
  const vivo = slots[Math.min(acceso, n - 1)];

  useEffect(() => {
    const el = atto.current, o = orologio.current;
    if (!el || !o) return;
    const minuti = minutiDi(orari.split(' ')), corre = prefersMotion();
    const telefono = window.matchMedia('(max-width: 860px)');
    const foto = [...el.querySelectorAll<HTMLElement>('[data-ora-foto]')];
    let centri: number[] = [], raf = 0, scritto = '';
    // Le misure si prendono all'ingresso e quando la pagina cambia altezza, non a ogni passo.
    const misura = () => { centri = centriDi(el); };
    const leggi = () => {
      raf = 0;
      if (telefono.matches) {
        foto.forEach((f, i) => {
          const t = oraDellaFoto((centri[i] - scrollY) / innerHeight, minuti[Math.max(i - 1, 0)], minuti[i], corre);
          if (f.textContent !== t) f.textContent = t;
        });
        return;
      }
      const { ora: testo, film } = leggiOrologio(scrollY + innerHeight / 2, centri, minuti, corre);
      if (testo !== scritto) o.textContent = scritto = testo;
      setAcceso(film);
    };
    const chiedi = () => { if (!raf) raf = requestAnimationFrame(leggi); };
    const rimisura = () => { misura(); chiedi(); };
    // Si ascolta lo scorrimento solo mentre l'atto è in vista.
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { rimisura(); addEventListener('scroll', chiedi, { passive: true }); }
      else { removeEventListener('scroll', chiedi); chiedi(); }
    });
    const ro = new ResizeObserver(rimisura);
    misura();
    io.observe(el);
    ro.observe(document.body);
    addEventListener('resize', rimisura);
    return () => {
      io.disconnect(); ro.disconnect();
      removeEventListener('scroll', chiedi); removeEventListener('resize', rimisura);
      cancelAnimationFrame(raf);
    };
  }, [orari]);

  /** Dalla scaletta: porta l'immagine di quel film a metà schermo, un po' più in alto, coi premi sotto. */
  const vaiAl = (i: number) => {
    if (!atto.current) return;
    window.scrollTo({ top: centriDi(atto.current)[i] - innerHeight / 2 + 60, behavior: prefersMotion() ? 'smooth' : 'auto' });
  };

  return (
    <section ref={atto} className={s.oggi} data-atto="oggi" aria-labelledby="oggi-titolo">
      <div className={s.lato} style={varDi(stanze[vivo.movie.id])}>
        <div className={s.fermo}>
          <h2 id="oggi-titolo" className={s.nome}>{nome}</h2>
          {/* L'ora di ogni film è scritta anche accanto al film: chi ascolta la pagina non sente l'orologio che corre. */}
          <p ref={orologio} className={s.orologio} aria-hidden>{ora(slots[0].show)}</p>
          {n > 1 && (
            <ol className={s.scaletta} aria-label={`La scaletta: ${nome.toLowerCase()}`}>
              {slots.map((x, i) => (
                <li key={x.movie.id}>
                  <button type="button" className={s.tappa} aria-current={i === acceso ? 'true' : undefined} onClick={() => vaiAl(i)}>
                    <span className={s.tappaOra}>{ora(x.show)}</span>
                    <span className={s.tappaNome}>{x.movie.title}</span>
                  </button>
                </li>
              ))}
            </ol>
          )}
          <Azione film={vivo.movie} show={vivo.show} now={now} />
        </div>
      </div>
      <div className={s.colonna}>
        {slots.map(({ movie, show }) => (
          <article key={movie.id} className={s.spettacolo} style={varDi(stanze[movie.id])} data-luce={movie.id} data-film-ancora={movie.id}>
            <div className={s.cornice} data-cornice>
              <Vicina><Image src={img(movie.backdrop_path || movie.poster_path, 'w1280')} alt="" fill sizes="(max-width: 860px) 100vw, 60vw" /></Vicina>
            </div>
            <p className={s.oraFoto} data-ora-foto aria-hidden>{ora(show)}</p>
            <Palmares film={movie} className={s.premi} />
            <h3 className={s.titolo}><FilmLogo film={movie} className={s.logo} verso="centro" sizes="(max-width: 860px) 70vw, 380px" /></h3>
            <Quando show={show} now={now} className={s.quando} />
            <Cartellino film={movie} show={show} now={now} parti={['film', 'versione']} />
            <Azione film={movie} show={show} now={now} />
          </article>
        ))}
      </div>
    </section>
  );
}

/** I centri delle immagini nella pagina: lì l'orologio segna l'ora di quel film. */
const centriDi = (atto: HTMLElement) => [...atto.querySelectorAll('[data-cornice]')].map(c => {
  const r = c.getBoundingClientRect();
  return r.top + scrollY + r.height / 2;
});

/** Prenota e posti: sul computer nella colonna ferma, sul telefono sotto ogni film. */
function Azione({ film, show, now }: { film: Film; show: Show; now: Date }) {
  // Esaurito oggi, ma con un'altra data: "Altre date" apre la sua pagina, su quella.
  const altra = show.isSoldOut ? nextShow(film, now) : null;
  return (
    <div className={s.azione}>
      <Prenota show={show} film={film} now={now} />
      {!show.isSoldOut && <Posti show={show} sempre />}
      {altra && !altra.isSoldOut && <Link href={linkFilm(film, altra.id)} prefetch={false} className={base.prenotaLink}>Altre date</Link>}
    </div>
  );
}
