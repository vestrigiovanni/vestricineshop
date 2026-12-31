import { INDIRIZZO, MOMENTI } from '@/components/Capodanno/notte';
import stanza from '../../_stanza.module.css';
import s from './Speciale.module.css';

/**
 * La pagina della notte di Capodanno 2026, da rivedere quando si vuole (chiesta
 * da Giovanni il giorno stesso: «non voglio che vada persa»). Dall'una di notte
 * del 1° gennaio 2027 i visitatori trovano scritto che è scomparsa; da qui si
 * apre com'era, a una certa ora di quella notte. È la pagina a controllare chi
 * guarda: lo stesso link, mandato a chi non è dentro al gestionale, non mostra niente.
 */
export default function NotteDiCapodanno() {
  return (
    <section id="capodanno" className={stanza.room} aria-labelledby="notte-di-capodanno">
      <div className={`${stanza.panel} ${s.notte}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- l'anteprima della pagina, già della misura giusta */}
        <img src={`${INDIRIZZO}/opengraph-image.jpg`} width={1200} height={630} loading="lazy" alt="Il 2026 dipinto di rosa, con una palla nera al posto dello zero" />
        <div>
          <h2 id="notte-di-capodanno" className={s.titoloSezione}>La notte di Capodanno</h2>
          <p className={stanza.hint}>
            La pagina di «La bola negra», cominciata nel 2026 e finita nel 2027. Dall’una di notte del 1° gennaio i visitatori
            non la vedono più. Tu la riapri da qui com’era, all’ora che vuoi.
          </p>
          <ul className={`${stanza.list} ${s.momenti}`}>
            {MOMENTI.map(m => (
              <li key={m.ora}>
                <a href={`${INDIRIZZO}?ora=${m.ora}`} target="_blank" rel="noopener">
                  <time>{m.ora}</time>
                  <span><b>{m.nome}</b><small>{m.testo}</small></span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
