'use client';

import Image from 'next/image';
import { useTrailer } from '@/context/TrailerContext';
import { trailersOf } from './programma';
import { Cartellino, Posti, Quando } from './Dati';
import { Film, FilmLogo, Prenota, Show, img } from './shared';
import base from './Home.module.css';
import s from './Apertura.module.css';

/**
 * Atto 1, il prossimo film. Quiete e attesa: il fondale sale dal nero, poi il
 * logo, il quando e Prenota, con lo stesso cartellino di ogni altro film
 * (regia, anno, durata, lingua, sala, premio col logo del festival).
 *
 * Il fondale sta fermo: è grande quanto lo schermo, e muoverlo o chiuderlo in
 * una cornice seguendo lo scorrimento, col processore, era un fotogramma ogni
 * 83 ms (misurato il 10 novembre 2026 nel Firefox di Giovanni). La profondità
 * la dà una cosa piccola: la locandina sale più in fretta della pagina, guidata
 * da `--sc-p`, il progresso dell'atto. Il testo resta dov'è: fino al 10 novembre
 * sfumava per primo, ma è un blocco grande sopra il fondale, e ogni passo della
 * dissolvenza faceva ridipingere fondale e velo lì sotto (dieci fotogrammi di
 * fila a 83–100 ms). Poi l'atto si scioglie nel fondo e sale via con lo
 * scorrimento del browser, testo compreso.
 */
export default function Apertura({ film, show, now }: { film: Film; show: Show; now: Date }) {
  const { openTrailer } = useTrailer();
  const trailers = trailersOf(film);

  return (
    <section className={s.apertura} data-atto="apertura" data-sc-act="pin" data-sc-span="1.7" style={{ height: '170vh' }} data-luce={film.id} data-film-ancora={film.id} aria-labelledby="apertura-titolo">
      <div className={`sc-stage ${s.palco}`} data-sc-stage>
        <div className={s.lontano}>
          {film.backdrop_path && (
            <div className={s.sorge}>
              <Image src={img(film.backdrop_path, 'original')} alt="" fill preload decoding="sync" sizes="100vw" className={s.fondale} />
            </div>
          )}
        </div>
        <div className={s.velo} />
        {/* Il logo della sala sta con l'apertura e se ne va con lei: in cima solo il logo,
            senza la barra che scendendo si faceva banda (Giovanni, 30 ottobre 2026). */}
        <Image src="/assets/vestri-cinema.png" alt="Vestri Cinema" width={437} height={373} className={s.marchio} loading="eager" />
        {film.poster_path && (
          <div className={s.vicino}>
            <div className={s.locandina}>
              <Image src={img(film.poster_path, 'w500')} alt={`Locandina di ${film.title}`} fill loading="eager" sizes="(max-width: 860px) 30vw, 20vw" />
            </div>
          </div>
        )}
        <div className={s.copia}>
          <div className={s.entra}>
            <h2 id="apertura-titolo" className={s.titolo}>
              <FilmLogo film={film} className={s.logo} subito sizes="(max-width: 860px) 80vw, 560px" />
            </h2>
            <Quando show={show} now={now} className={s.quando} />
            <Cartellino film={film} show={show} now={now} className={s.cartellino} />
            <div className={s.azioni}>
              <Prenota show={show} film={film} now={now} />
              {!show.isSoldOut && <Posti show={show} sempre />}
              {trailers.length > 0 && <button type="button" className={base.prenotaLink + ' ' + s.trailer} onClick={() => openTrailer({ chiavi: trailers, titolo: film.title, foto: img(film.backdrop_path, 'w1280') })}>Guarda il trailer</button>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
