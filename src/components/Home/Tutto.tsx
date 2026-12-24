'use client';

import { useMemo, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import type { Giorno, Slot } from './programma';
import { dividi } from './cartellone';
import { Film, giornoDi, vaiA } from './shared';
import Muro from './Muro';
import Palinsesto from './Palinsesto';
import Coda from './Coda';
import FermoImmagine from './FermoImmagine';
import base from './Home.module.css';
import s from './Tutto.module.css';

/**
 * Atto 7, tutto il programma: la chiusura, che resta. In quattro tempi, scelti
 * da Giovanni il 24 dicembre 2026 fra opzioni che gli piacevano tutte: i primi
 * tre giorni sono un muro di locandine che si riordina, i tre dopo un
 * palinsesto dove ogni film è lungo quanto dura, altri tre scorrono come i
 * titoli di coda, e il resto è una lista col fermo immagine di fianco. Prima erano 29 locandine uguali e 24 righe uguali, una per giorno.
 *
 * `altri` sono i film di «Più avanti» rimasti senza parete: la riga che li
 * annuncia sta qui, attaccata al titolo (Giovanni: "sono troppo distanti").
 */
export default function Tutto({ film, giorni, altri, now }: { film: Slot<Film>[]; giorni: Giorno<Film>[]; altri: number; now: Date }) {
  const { muro, palinsesto, coda, fermo } = useMemo(() => dividi(giorni), [giorni]);
  // Lo spettacolo scelto nel palinsesto sta qui: ci si arriva anche toccando una locandina del muro.
  const [scelto, setScelto] = useState<number | null>(null);
  const spettacoli = giorni.reduce((n, g) => n + g.slots.length, 0);
  return (
    <section id="programma" className={s.tutto} data-atto="tutto" aria-labelledby="tutto-titolo">
      <header className={s.capo} data-sc-in>
        {altri > 0 && (
          <p className={s.altri}>
            <a href="#programma" onClick={e => { e.preventDefault(); vaiA('#tutto-titolo', 32); }}>
              {altri === 1 ? 'Un altro film è nel programma' : `Gli altri ${altri} film sono nel programma`} <ArrowDown size={16} strokeWidth={2} aria-hidden />
            </a>
          </p>
        )}
        <h2 id="tutto-titolo" className={`${base.attoTitolo} ${s.titolo}`}>Tutto il programma.</h2>
        <p className={base.attoSotto}>
          {film.length === 1 ? 'Un film' : `${film.length} film`}, {spettacoli === 1 ? 'uno spettacolo' : `${spettacoli} spettacoli`}
          {giorni.length > 1 && `, ${arco(giorni, now)}`}.
        </p>
      </header>
      <Muro film={film} giorni={muro} now={now} onSpettacolo={setScelto} />
      {palinsesto.length > 0 && <Palinsesto titolo={titoloDi(palinsesto, now)} giorni={palinsesto} tutti={giorni} now={now} scelto={scelto} onScelto={setScelto} />}
      {coda.length > 0 && <Coda titolo={titoloDi(coda, now)} giorni={coda} now={now} />}
      {fermo.length > 0 && <FermoImmagine titolo={titoloDi(fermo, now)} giorni={fermo} now={now} scelto={scelto} />}
    </section>
  );
}

const nome = (g: Giorno<Film>, now: Date) => giornoDi(g.slots[0].show.date, now).toLowerCase();
const arco = (giorni: Giorno<Film>[], now: Date) => `da ${nome(giorni[0], now)} a ${nome(giorni[giorni.length - 1], now)}`;
const titoloDi = (giorni: Giorno<Film>[], now: Date) => {
  const t = giorni.length > 1 ? arco(giorni, now) : nome(giorni[0], now);
  return `${t.charAt(0).toUpperCase()}${t.slice(1)}.`;
};
