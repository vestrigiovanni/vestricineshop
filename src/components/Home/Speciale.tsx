'use client';

import type { CSSProperties } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useTrailer } from '@/context/TrailerContext';
import { trailersOf } from './programma';
import { CAPODANNO } from '@/utils/linkFilm';
import { quando as quandoShow, sala } from './metadati';
import type { SpecialeInSala } from './proiezioneSpeciale';
import { useStanze, varDi } from './Luce';
import { Posti } from './Dati';
import { Film, FilmLogo, Prenota, immagine } from './shared';
import { logoTestata } from './loghiStampa';
import { Critica } from './Critica';
import base from './Home.module.css';
import s from './Speciale.module.css';

/**
 * La proiezione speciale (25 novembre 2026): finché è in programma apre la
 * home, prima di tutto il resto. Una pagina d'apertura come quella di un
 * distributore, col primo piano del film, il logo della casa (A24) e il titolo
 * grande; poi le frasi della critica, una per schermata, ciascuna sul suo
 * fotogramma. Chiesta da Giovanni con le schermate del sito di I Wonder
 * Pictures. Le date sono quelle del cinema (`periodo`), non quelle
 * dell'anteprima nazionale stampate nel materiale; sotto, sala e orari.
 *
 * Le immagini stanno ferme, scorre la pagina: niente sfumature CSS grandi (il
 * velo è un'immagine), niente ombre, niente entrate a tempo. Col processore,
 * nel Firefox di Giovanni, sono le cose che costano (vedi scroll-craft-home).
 * Si muovono solo le frasi della critica, legate allo scorrimento (Critica.tsx).
 *
 * Prenota fa quello che fa ovunque: porta alla pagina del film, con quella
 * proiezione già scelta.
 */
export default function Speciale({ dati, now }: { dati: SpecialeInSala<Film>; now: Date }) {
  const { openTrailer } = useTrailer();
  const { stanze } = useStanze();
  const { speciale, movie, show, quando } = dati;
  const trailers = trailersOf(movie);
  const dove = sala(show);
  // La notte di Capodanno è una sera sola: si dice quella, non la rassegna.
  const notte = show.id === CAPODANNO.spettacolo;
  // Cominciato il film, lo spettacolo esce dal programma: fino all'una alla sua pagina si arriva da qui.
  const inCorso = +now >= CAPODANNO.comincia && +now < CAPODANNO.sparisce;

  return (
    <section className={s.speciale} data-atto="speciale" style={varDi(stanze[movie.id])} data-luce={movie.id} data-film-ancora={movie.id}
      aria-labelledby="speciale-titolo">
      <div className={s.apertura}>
        {/* `sync`: è la prima cosa che si vede. Con la decodifica rimandata, su Chrome la pagina
            si disegnava col testo e il fondo nero, e la foto compariva solo al primo scorrimento. */}
        <Image src={immagine(speciale.fondale, 'original')} alt="" fill preload decoding="sync" sizes="100vw" className={s.fondale} style={{ '--fuoco': `${speciale.fuoco ?? 50}%` } as CSSProperties} />
        <div className={s.velo} />
        {/* Come la collaborazione di una maison: Vestri Cinema × la casa del film. */}
        <div className={s.collab}>
          <Image src="/assets/vestri-cinema.png" alt="Vestri Cinema" width={437} height={373} className={s.marchio} loading="eager" />
          {speciale.casa.logo && (
            <>
              <span className={s.per} aria-label="con">×</span>
              <Image src={immagine(speciale.casa.logo, 'w500')} alt={speciale.casa.nome} width={500} height={205} className={s.casa} loading="eager" />
            </>
          )}
        </div>
        <div className={s.copia}>
          {speciale.sopra && <p className={s.sopra}>{speciale.sopra}</p>}
          {/* Il logo del film, come nel materiale del distributore; senza logo, il titolo scritto. */}
          <h2 id="speciale-titolo" className={s.titolo}>
            {movie.logo_path && movie.logo_path !== 'none'
              ? <FilmLogo film={movie} className={s.logoTitolo} subito taglia="original" sizes="(max-width: 860px) 86vw, 760px" />
              : movie.title}
          </h2>
          <p className={s.evento}>{notte ? 'Notte di Capodanno' : 'Proiezione speciale'}</p>
          <p className={s.dove}>{notte ? quandoShow(show, now) : dati.periodo}</p>
          {(dove || quando) && <p className={s.orari}>{[dove, notte ? 'finisce alle 00:29' : quando].filter(Boolean).join(', ')}</p>}
          <div className={s.azioni}>
            <Prenota show={show} film={movie} now={now} />
            {!show.isSoldOut && <Posti show={show} sempre />}
            {trailers.length > 0 && <button type="button" className={base.prenotaLink} onClick={() => openTrailer({ chiavi: trailers, titolo: movie.title, foto: immagine(speciale.fondale) })}>Guarda il trailer</button>}
            {inCorso && <Link href={CAPODANNO.indirizzo} prefetch={false} className={base.prenotaLink}>Guarda la notte di Capodanno</Link>}
          </div>
        </div>
      </div>

      {speciale.citazioni.map(c => {
        const logo = c.fonte ? logoTestata(c.fonte) : null;
        return (
          <Critica key={`${c.fonte}-${c.testo}`} className={s.citazione} testo={c.testo} traduzione={c.traduzione}
            fondale={<Image src={immagine(c.fondale, 'original')} alt="" fill sizes="100vw" className={s.fondale} />}
            // Come nel trailer: «NOME, testata»; la testata col suo logo ufficiale, se l'abbiamo.
            firma={<>
              {c.critico && <span>{c.critico}{c.fonte ? ', ' : ''}</span>}
              {logo
                // eslint-disable-next-line @next/next/no-img-element -- logo piccolo, già della misura giusta
                ? <img src={logo} alt={c.fonte} className={s.testata} />
                : c.fonte && <span className={s.testataScritta}>{c.fonte}</span>}
            </>} />
        );
      })}
    </section>
  );
}
