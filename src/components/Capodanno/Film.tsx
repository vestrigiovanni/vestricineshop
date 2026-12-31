'use client';

import Image from 'next/image';
import { Play } from 'lucide-react';
import { useTrailer } from '@/context/TrailerContext';
import { immagine } from '../Home/shared';
import Numero from './Numero';
import { EPOCHE, LUCERNARIO, TITOLI } from './notte';
import s from './Capodanno.module.css';

/**
 * Il film, al buio. Dopo la palla nera che ha coperto tutto arriva il suo
 * contrario, il lucernario tondo e pieno di luce: da lì parte il trailer. Poi
 * perché si chiama così, le tre storie e i titoli di coda.
 */
export default function Film({ trailers }: { trailers: string[] }) {
  const { openTrailer } = useTrailer();
  return (
    <section className={s.film} data-tinta="#050308" aria-labelledby="perche">
      <div className={s.lucernario}>
        <Image src={immagine(LUCERNARIO)} alt="Un fotogramma del film: un uomo sotto un grande lucernario tondo, sfondato, con la neve che entra" fill sizes="(max-width: 860px) 94vw, 56vw" />
        {trailers.length > 0 && <button type="button" onClick={() => openTrailer({ chiavi: trailers, titolo: 'La bola negra', foto: immagine(LUCERNARIO) })}>
          <Play size={34} fill="currentColor" strokeWidth={0} aria-hidden />Guarda il trailer
        </button>}
      </div>
      <div className={s.perche}>
        <h2 id="perche">Perché una palla nera</h2>
        <p>Nel 1932 al Casino di Granada i soci decidevano con le palline chi poteva entrare. Bianca voleva dire sì, nera no, e una sola nera bastava a lasciare fuori qualcuno.</p>
        <p>Federico García Lorca cominciò a scriverne, e di «La bola negra» restano quattro pagine. Il film di Javier Ambrossi e Javier Calvo riparte da lì e segue tre uomini in tre anni diversi.</p>
      </div>
      <ol className={s.epoche}>
        {EPOCHE.map(e => (
          <li key={e.anno}>
            <div className={s.tondo}><Image src={immagine(e.foto)} alt={e.alt} fill sizes="(max-width: 860px) 78vw, 30vw" style={{ objectPosition: e.centro }} /></div>
            <h3><Numero n={e.anno} palla="palla-notte-p" /></h3>
            <p>{e.testo}</p>
          </li>
        ))}
      </ol>
      <dl className={s.titoli}>
        {TITOLI.map(([ruolo, nome]) => <div key={ruolo}><dt>{ruolo}</dt><dd>{nome}</dd></div>)}
      </dl>
    </section>
  );
}
