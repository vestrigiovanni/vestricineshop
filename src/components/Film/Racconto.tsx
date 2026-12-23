'use client';

import { useRef, type ReactNode, type RefObject } from 'react';
import Image from 'next/image';
import { motion, useTransform, type MotionValue } from 'motion/react';
import RatingBadge from '@/components/RatingBadge';
import type { DatiPagina, Persona } from '@/services/paginaFilm';
import { Palmares } from '../Home/Dati';
import { durata, generi, premi, titoloOriginale, voto } from '../Home/metadati';
import { img } from '../Home/shared';
import { eta } from './dati';
import { stringi, useTratto } from './scorrimento';
import s from './Racconto.module.css';

/** Un quadro va da quando si affaccia dal basso (0) a quando è uscito in alto (1). */
const QUADRO = (top: number, h: number, vh: number): [number, number] => [top - vh, top + h];

/**
 * Il racconto, sul nero: trama, regia, cast, età e il resto, uno per volta.
 * Dietro, a ogni quadro, un fotogramma del film sale dal nero e ci torna. I
 * fotogrammi stanno fermi al loro posto (è il testo che scorre), così si vedono
 * interi e nitidi e il browser deve solo cambiarne la trasparenza.
 */
export default function Racconto({ dati, spento, root }: { dati: DatiPagina; spento: boolean; root: RefObject<HTMLElement | null> }) {
  const { film, trama, regia, cast, fondali } = dati;
  const anni = eta(film);
  const conPremi = premi(film).length > 0;
  const righe = [
    ['Durata', durata(film.runtime)],
    ['Anno', film.release_year || ''],
    ['Genere', generi(film).join(', ')],
    ['Titolo originale', titoloOriginale(film)],
    ['Voto su TMDB', voto(film)],
  ].filter(([, v]) => v);

  const quadri: { chiave: string; dentro: (p: MotionValue<number>) => ReactNode }[] = [
    ...(trama ? [{ chiave: 'trama', dentro: (p: MotionValue<number>) => <Trama testo={trama} p={p} spento={spento} /> }] : []),
    ...(regia.length ? [{ chiave: 'regia', dentro: (p: MotionValue<number>) => <Regia persone={regia} p={p} spento={spento} /> }] : []),
    ...(cast.length ? [{ chiave: 'cast', dentro: (p: MotionValue<number>) => <Cast persone={cast} p={p} spento={spento} /> }] : []),
    {
      chiave: 'scheda',
      dentro: (p: MotionValue<number>) => (
        <Sfila p={p} spento={spento} className={s.scheda}>
          <div className={s.eta} data-limite={anni.limite ? '' : undefined}>
            <RatingBadge rating={anni.sigla} size="lg" className={s.bollino} />
            <p>{anni.frase}</p>
          </div>
          {righe.length > 0 && (
            <dl className={s.righe}>
              {righe.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
          )}
          {conPremi && <Palmares film={film} className={s.premi} />}
        </Sfila>
      ),
    },
  ];

  return (
    <section className={s.racconto} aria-label={`${film.title}: il film`}>
      <Quadri quadri={quadri} fondali={fondali} spento={spento} root={root} />
    </section>
  );
}

function Quadri({ quadri, fondali, spento, root }: { quadri: { chiave: string; dentro: (p: MotionValue<number>) => ReactNode }[]; fondali: string[]; spento: boolean; root: RefObject<HTMLElement | null> }) {
  return (
    <>
      {quadri.map((q, i) => (
        <Quadro key={q.chiave} fondale={fondali.length ? fondali[i % fondali.length] : ''} spento={spento} root={root} nome={q.chiave}>{q.dentro}</Quadro>
      ))}
    </>
  );
}

function Quadro({ nome, fondale, spento, root, children }: { nome: string; fondale: string; spento: boolean; root: RefObject<HTMLElement | null>; children: (p: MotionValue<number>) => ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const p = useTratto(ref, QUADRO);
  // Sale dal nero mentre il testo arriva, e torna nero prima che cominci il quadro dopo.
  const opacity = useTransform(p, v => {
    const o = Math.min(stringi((v - 0.2) / 0.24), stringi((0.82 - v) / 0.24));
    // Nel modo leggero niente dissolvenza a tutto schermo passo per passo: acceso o spento.
    return root.current?.dataset.leggero === undefined ? o * o * (3 - 2 * o) : o > 0.4 ? 1 : 0;
  });
  const scale = useTransform(p, [0.1, 0.9], [1.1, 1]);
  const visibility = useTransform(opacity, v => (v > 0.001 ? 'visible' : 'hidden'));
  return (
    <article ref={ref} className={s.quadro} data-quadro={nome}>
      {fondale && (
        <div className={s.fermo} aria-hidden>
          {/* Sfuma solo la foto (`--acceso`, letto dal foglio di stile), non lei e l'ombra insieme:
              sul nero il risultato è lo stesso, e il browser non deve fondere un gruppo a tutto schermo. */}
          <motion.div className={s.fotogramma} style={spento ? undefined : { visibility }}>
            <motion.div className={s.immagine} style={spento ? undefined : { scale, '--acceso': opacity } as object}>
              <Image src={img(fondale, 'original')} alt="" fill sizes="100vw" loading="lazy" />
            </motion.div>
            <div className={s.ombra} />
          </motion.div>
        </div>
      )}
      <div className={s.testo}>{children(p)}</div>
    </article>
  );
}

/** Le parole della trama si accendono una dopo l'altra, col passo di chi scorre. */
function Trama({ testo, p, spento }: { testo: string; p: MotionValue<number>; spento: boolean }) {
  const parole = testo.split(/\s+/);
  return (
    <p className={s.trama} aria-label={testo}>
      {parole.map((parola, i) => (
        <span key={i} aria-hidden>{i > 0 && ' '}<Parola p={p} da={0.24 + (i / parole.length) * 0.24} spento={spento}>{parola}</Parola></span>
      ))}
    </p>
  );
}
function Parola({ p, da, spento, children }: { p: MotionValue<number>; da: number; spento: boolean; children: string }) {
  const opacity = useTransform(p, [da, da + 0.06], [0.14, 1]);
  return <motion.span className={s.parola} style={spento ? undefined : { opacity }}>{children}</motion.span>;
}

/** Un blocco che entra dal basso, resta, e sfuma uscendo. `i` lo fa partire dopo i suoi vicini. */
function Sfila({ p, i = 0, spento, className, children }: { p: MotionValue<number>; i?: number; spento: boolean; className?: string; children: ReactNode }) {
  const da = 0.2 + i * 0.022;
  const opacity = useTransform(p, [da, da + 0.13, 0.74, 0.88], [0, 1, 1, 0]);
  const y = useTransform(p, v => { const t = 1 - stringi((v - da) / 0.2); return t * t * 90; });
  return <motion.div className={className} style={spento ? undefined : { opacity, y }}>{children}</motion.div>;
}

function Regia({ persone, p, spento }: { persone: Persona[]; p: MotionValue<number>; spento: boolean }) {
  return (
    <Sfila p={p} spento={spento} className={s.regia}>
      {persone.some(x => x.foto) && (
        <div className={s.registi}>
          {persone.filter(x => x.foto).map(x => <Volto key={x.nome} persona={x} className={s.regista} sizes="(max-width: 860px) 44vw, 260px" />)}
        </div>
      )}
      <div>
        <p className={s.etichetta}>Regia</p>
        <h2 className={s.nome}>{persone.map(x => x.nome).join(persone.length === 2 ? ' e ' : ', ')}</h2>
      </div>
    </Sfila>
  );
}

/**
 * Il cast: prima chi ha un volto, poi gli altri solo per nome. Un riquadro
 * vuoto con le iniziali non dice niente, e ne servirebbero anche tre su cinque.
 */
function Cast({ persone, p, spento }: { persone: Persona[]; p: MotionValue<number>; spento: boolean }) {
  const volti = persone.filter(x => x.foto), altri = persone.filter(x => !x.foto);
  return (
    <div>
      <Sfila p={p} spento={spento}><h2 className={s.etichetta}>Con</h2></Sfila>
      {volti.length > 0 && (
        <ul className={s.cast} data-quanti={volti.length}>
          {volti.map((x, i) => (
            <li key={x.nome}>
              <Sfila p={p} i={i} spento={spento}>
                <Volto persona={x} className={s.volto} sizes="(max-width: 860px) 30vw, 170px" />
                <Nome persona={x} />
              </Sfila>
            </li>
          ))}
        </ul>
      )}
      {altri.length > 0 && (
        <ul className={s.altri} data-soli={volti.length ? undefined : ''}>
          {altri.map((x, i) => <li key={x.nome}><Sfila p={p} i={volti.length + i} spento={spento}><Nome persona={x} /></Sfila></li>)}
        </ul>
      )}
    </div>
  );
}

function Nome({ persona }: { persona: Persona }) {
  return (
    <>
      <p className={s.attore}>{persona.nome}</p>
      {persona.ruolo && <p className={s.ruolo}>{persona.ruolo}</p>}
    </>
  );
}

function Volto({ persona, className, sizes }: { persona: Persona; className: string; sizes: string }) {
  return <div className={className}><Image src={img(persona.foto, 'h632')} alt="" fill sizes={sizes} loading="lazy" unoptimized /></div>;
}
