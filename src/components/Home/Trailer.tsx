'use client';

import { Fragment, useEffect, useRef } from 'react';
import Image from 'next/image';
import { useTrailer } from '@/context/TrailerContext';
import type { Slot } from './programma';
import { Cartellino, Posti, Quando } from './Dati';
import { Film, FilmLogo, Prenota, img, prefersMotion } from './shared';
import { useTrailerMuto } from './trailerMuto';
import base from './Home.module.css';
import s from './Trailer.module.css';

/** Quante parole del motto si stanno accendendo insieme. */
const ONDA = 2.2;

/**
 * Atto 4, le luci si spengono: resta una riga sola, il motto del film che sta
 * per arrivare (se TMDB ne ha uno: non se ne inventano). Le parole si accendono
 * una dopo l'altra col passo di chi scorre, come la trama nella pagina del film.
 * Fino al 23 dicembre 2026 il motto era piccolo in fondo a uno schermo intero
 * di nero, e sembrava una pagina rotta: adesso arriva subito, in grande.
 *
 * Lo scorrimento scrive un numero solo (`--q`, da 0 a 1); il resto lo fa il
 * foglio di stile. Senza `--q` (meno movimento, modo leggero) è tutto acceso.
 *
 * Il buio è dipinto nella pagina (una sfumatura che scorre con lei), non è la
 * luce d'ambiente che cala a tempo: quella, a tutto schermo, col processore
 * teneva lento un fotogramma su due proprio qui.
 */
export function Silenzio({ film }: { film: Film }) {
  const parole = (film.tagline || '').trim().split(/\s+/).filter(Boolean);
  const riga = useRef<HTMLParagraphElement>(null);
  const n = parole.length;
  useEffect(() => {
    const el = riga.current;
    if (!el || !prefersMotion()) return;
    let raf = 0, cima = 0, alto = 1, ultimo = -1;
    const misura = () => { const r = el.getBoundingClientRect(); cima = r.top + r.height / 2 + scrollY; alto = innerHeight; };
    const leggi = () => {
      raf = 0;
      // Da quando il centro della riga è al 96% dello schermo a quando è al 48%.
      const q = Math.round(Math.min(1, Math.max(0, (0.96 - (cima - scrollY) / alto) / 0.48)) * 1000) / 1000;
      if (q !== ultimo) { ultimo = q; el.style.setProperty('--q', String(q)); }
    };
    const chiedi = () => { if (!raf) raf = requestAnimationFrame(leggi); };
    const rimisura = () => { misura(); chiedi(); };
    const io = new IntersectionObserver(entries => {
      if (entries[entries.length - 1].isIntersecting) { rimisura(); addEventListener('scroll', chiedi, { passive: true }); }
      else { removeEventListener('scroll', chiedi); chiedi(); }
    }, { rootMargin: '20% 0px' });
    io.observe(el);
    addEventListener('resize', rimisura);
    return () => { io.disconnect(); removeEventListener('scroll', chiedi); removeEventListener('resize', rimisura); cancelAnimationFrame(raf); };
  }, [n]);
  return (
    <section className={s.silenzio} data-atto="silenzio" data-sc-act="flow" data-luce="buio" data-motto={n ? '' : undefined} aria-label="Si spengono le luci">
      {n > 0 && (
        <p ref={riga} className={s.motto} style={{ '--n': n + ONDA, '--onda': ONDA } as object}>
          {parole.map((parola, i) => (
            <Fragment key={i}>{i > 0 && ' '}<span className={s.parola} style={{ '--i': i } as object}>{parola}</span></Fragment>
          ))}
        </p>
      )}
    </section>
  );
}

/**
 * Atto 5, il trailer: il picco della pagina, quello che Giovanni vuole far
 * ricordare. Il trailer parte muto appena la pagina ha finito di caricarsi,
 * non quando ci si avvicina: chi ci arriva lo trova già avviato, a metà
 * ("il trailer va fatto partire appena l'utente si collega sul sito",
 * 26 ottobre 2026). Sale con le dita dentro una cornice, si allarga a tutto
 * schermo e si ferma lì a farsi guardare. Solo alla fine arrivano il logo e
 * Prenota.
 */
export default function Trailer({ slot, trailerKey, now }: { slot: Slot<Film>; trailerKey: string; now: Date }) {
  const { movie: film, show } = slot;
  const { openTrailer } = useTrailer();
  const root = useRef<HTMLElement>(null);
  const { acceso, va, iframe } = useTrailerMuto(root, trailerKey);
  // Verso la fine arrivano il velo e il testo. Il velo copre mezzo schermo: si accende
  // a tempo, una volta, invece di seguire lo scorrimento passo per passo.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let raf = 0, cima = 0, corsa = 1, fine = false;
    const misura = () => { cima = el.getBoundingClientRect().top + scrollY; corsa = Math.max(el.offsetHeight - innerHeight, 1); };
    const leggi = () => {
      raf = 0;
      const ora = (scrollY - cima) / corsa >= 0.72;
      if (ora !== fine) { fine = ora; el.toggleAttribute('data-fine', ora); }
    };
    const chiedi = () => { if (!raf) raf = requestAnimationFrame(leggi); };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { misura(); addEventListener('scroll', chiedi, { passive: true }); chiedi(); }
      else removeEventListener('scroll', chiedi);
    });
    io.observe(el);
    addEventListener('resize', misura);
    return () => { io.disconnect(); removeEventListener('scroll', chiedi); removeEventListener('resize', misura); cancelAnimationFrame(raf); };
  }, []);

  return (
    <section ref={root} className={s.trailer} data-atto="trailer" data-sc-act="pin" data-sc-span="3.6" style={{ height: '360vh' }} data-luce="buio" data-film-ancora={film.id} aria-labelledby="trailer-titolo">
      <div className={`sc-stage ${s.palco}`} data-sc-stage>
        <div className={s.schermo}>
          {acceso && (
            <iframe {...iframe} className={s.video} title={`Trailer di ${film.title}, senza audio`} />
          )}
          <div className={s.attesa} style={{ opacity: va ? 0 : 1 }}>
            {film.backdrop_path && <Image src={img(film.backdrop_path, 'w1280')} alt="" fill sizes="100vw" />}
          </div>
          <div className={s.velo} />
        </div>
        <div className={s.copia} data-sc-cue="0.74 1 0.25 0.08" data-luce={film.id} data-luce-da="0.74" data-luce-a="1.01">
          <h2 id="trailer-titolo" className={s.titolo}><FilmLogo film={film} className={s.logo} sizes="(max-width: 860px) 70vw, 460px" /></h2>
          <Quando show={show} now={now} className={s.quando} />
          <Cartellino film={film} show={show} now={now} parti={['film', 'versione']} className={s.cartellino} />
          <div className={s.azioni}>
            <Prenota show={show} film={film} now={now} />
            {!show.isSoldOut && <Posti show={show} sempre />}
            <button type="button" className={base.prenotaLink} onClick={() => openTrailer(trailerKey)}>Guarda con l&apos;audio</button>
          </div>
        </div>
      </div>
    </section>
  );
}
