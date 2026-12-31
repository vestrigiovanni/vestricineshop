'use client';

import type { CSSProperties } from 'react';
import Link from 'next/link';
import Condividi from '../Film/Condividi';
import { ContoDipinto } from './Conto';
import Numero from './Numero';
import { FILM, INDIRIZZO, TAPPE, lungoLaNotte } from './notte';
import { useOrologio } from './orologio';
import s from './Capodanno.module.css';

/** Come sta una poltrona: libera, presa, o non si sa ancora. */
export type Poltrona = boolean | null;

/**
 * L'anno nuovo: le tre poltrone, che si votano come al Casino di Granada (palla
 * bianca libera, palla nera presa), la notte ora per ora con la palla ferma
 * sull'ora vera, e il conto alla rovescia con cui la pagina se ne va.
 */
export default function Dopo({ server, poltrone, aperta, esaurito, ricordo, onPrenota, altre }: {
  server: number; poltrone: Poltrona[]; /** Si può ancora prenotare. */ aperta: boolean; esaurito: boolean; ricordo: boolean; onPrenota: () => void; altre: { id: number; quando: string; link: string }[];
}) {
  const qui = useOrologio(o => Math.round(lungoLaNotte(o) * 200) / 200, server);
  const libere = poltrone.filter(p => p === true).length, saputo = poltrone.every(p => p !== null);
  return (
    <>
      <section className={s.dopo} data-tinta="#f1a39e" data-banco="" aria-labelledby="poltrone">
        <div className={s.duemila}><Numero n="2027" colore="neve" grande palla="palla-rosa" /></div>
        <div className={s.sala}>
          <h2 id="poltrone">Tre poltrone in Sala Niccolini</h2>
          <p>{aperta ? 'Palla bianca, la poltrona è libera. Palla nera, è già presa.' : esaurito ? 'Tre palle nere: sono tutte prese.' : 'Le prenotazioni per stanotte sono chiuse.'}</p>
          <ul className={s.poltrone}>
            {poltrone.map((libera, i) => (
              <li key={i}>
                <button type="button" onClick={onPrenota} disabled={!aperta || ricordo || libera === false} aria-label={`Poltrona ${i + 1}${libera === false ? ', presa' : aperta && !ricordo ? ', libera: prenota' : ''}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- già della misura giusta */}
                  <img src={`/capodanno/${libera === false || !aperta ? 'palla-rosa' : 'palla-bianca'}.webp`} width={420} height={420} loading="lazy" alt="" draggable={false} data-attesa={libera === null && !ricordo ? '' : undefined} />
                </button>
              </li>
            ))}
          </ul>
          {aperta && !ricordo && <button type="button" className={s.prenota} onClick={onPrenota}>{saputo && libere === 1 ? 'Prenota l’ultima poltrona' : 'Prenota la tua poltrona'}</button>}
          {aperta && ricordo && <p className={s.chiuso}>Quella notte è passata: da qui non si prenota più.</p>}
          {altre.length > 0 && (
            <p className={s.altre}>{!aperta ? 'Il film torna ' : ricordo ? 'Il film tornava ' : 'Se stanotte non puoi, il film torna '}
              {altre.map((a, i) => <span key={a.id}>{i > 0 && (i === altre.length - 1 ? ' e ' : ', ')}<Link href={a.link} prefetch={false}>{a.quando}</Link></span>)}.
            </p>
          )}
        </div>
        <div className={s.ore}>
          <h2>Stanotte, ora per ora. La palla è adesso.</h2>
          <div className={s.linea} style={{ '--qui': qui } as CSSProperties}>
            <ol>
              {TAPPE.map((t, i) => (
                <li key={t.ora} data-passata={i < qui ? '' : undefined}><time>{t.ora}</time><span>{t.testo}{t.nota && <small>{t.nota}</small>}</span></li>
              ))}
            </ol>
            {/* eslint-disable-next-line @next/next/no-img-element -- già della misura giusta */}
            <img src="/capodanno/palla-rosa.webp" width={900} height={900} loading="lazy" alt="" aria-hidden="true" />
          </div>
        </div>
      </section>
      <section className={s.addio} data-tinta="#050308" aria-label="Questa pagina scompare">
        <p>Questa pagina scompare fra</p>
        <ContoDipinto server={server} />
        <p>All’una di notte si spegne e non torna più. Il film esce nei cinema italiani il 14 gennaio 2027.</p>
        <nav>
          <Condividi percorso={INDIRIZZO} titolo="La bola negra, notte di Capodanno al Vestri Cinema" etichetta="Condividi la pagina" className={s.manda} conTesto />
          <Link href="/" prefetch={false}>Vestri Cinema</Link>
          <a href={`https://www.themoviedb.org/movie/${FILM}`} target="_blank" rel="noreferrer">Fotogrammi da TMDB</a>
        </nav>
      </section>
    </>
  );
}
