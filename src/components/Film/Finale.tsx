'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { motion, useMotionValueEvent, useTransform } from 'motion/react';
import { Play, Volume2, VolumeX } from 'lucide-react';
import { useTrailer } from '@/context/TrailerContext';
import type { DatiPagina } from '@/services/paginaFilm';
import { img } from '../Home/shared';
import { useTrailerMuto } from '../Home/trailerMuto';
import { fra, morbido, useTratto } from './scorrimento';
import s from './Finale.module.css';

/** Da quando l'atto si ferma a quando finisce la pagina. */
const FERMO = (top: number, h: number, vh: number): [number, number] => [top - vh * 0.35, top + h - vh];
/** A che punto lo schermo è tutto pieno: l'ultimo tratto è solo il trailer. */
const PIENO = 0.88;

/**
 * La fine della pagina: il trailer muto, che andava già da quando la pagina si è
 * aperta, sale da sotto in una cornice e scorrendo si prende tutto lo schermo.
 * Sul telefono in verticale il video resta intero, largo quanto lo schermo: il
 * resto lo riempie la luce del film.
 */
export default function Finale({ dati, spento }: { dati: DatiPagina; spento: boolean }) {
  const { film, trailer, bande, fondali, luce } = dati;
  const root = useRef<HTMLElement>(null);
  const { openTrailer } = useTrailer();
  const { acceso, va, iframe, comanda, orologio } = useTrailerMuto(root, trailer);
  // Da muto YouTube accende i sottotitoli automatici ("[singing]"): via, è il film che deve parlare.
  useEffect(() => { if (va) { comanda('unloadModule', ['captions']); comanda('unloadModule', ['cc']); } }, [va, comanda]);
  const p = useTratto(root, FERMO);
  const e = useTransform(p, v => morbido(v / PIENO));
  const clipPath = useTransform(e, v => `inset(${fra(19, 0, v).toFixed(2)}svh ${fra(15, 0, v).toFixed(2)}vw round ${fra(34, 0, v).toFixed(1)}px)`);
  const scale = useTransform(e, [0, 1], [1.16, 1]);
  // Quanto ingrandire perché le bande nere del video finiscano fuori dallo schermo.
  const nere = Math.max(bande.sopra, bande.lati);
  const zoom = nere ? 1.008 / (1 - 2 * nere) : 1;

  // L'audio si accende nel video che sta già andando. Se il browser non lo
  // permette (Safari su iPhone), si apre il trailer intero col suo lettore.
  const [audio, setAudio] = useState(false);
  const prova = useRef(0);
  useEffect(() => () => clearTimeout(prova.current), []);
  const cambiaAudio = () => {
    clearTimeout(prova.current);
    if (audio) { comanda('mute'); setAudio(false); return; }
    if (!va) { openTrailer(trailer); return; }
    comanda('unMute'); comanda('setVolume', [100]); comanda('playVideo');
    setAudio(true);
    prova.current = window.setTimeout(() => {
      const o = orologio.current;
      if (o.stato === 1 && !o.muto) return;
      comanda('mute'); comanda('playVideo');
      setAudio(false);
      openTrailer(trailer);
    }, 900);
  };
  const [pieno, setPieno] = useState(false);
  useMotionValueEvent(e, 'change', v => {
    const su = v > 0.82;
    setPieno(su);
    // Tornando su, il trailer torna muto: non si sente un video che non si vede.
    if (!su && audio) { clearTimeout(prova.current); comanda('mute'); setAudio(false); }
  });

  if (!trailer && !fondali.length) return null;
  return (
    <section ref={root} className={s.finale} aria-label={trailer ? `Il trailer di ${film.title}` : film.title}>
      <div className={s.palco}>
        <motion.div className={s.schermo} style={spento ? undefined : { clipPath }}>
          {luce.sfondo && <div className={s.sfondo} aria-hidden style={{ backgroundImage: `url(${luce.sfondo})` }} />}
          <motion.div className={s.video} data-foto={trailer ? undefined : ''} style={spento ? undefined : { scale }}>
            {acceso && trailer && <iframe {...iframe} className={s.iframe} style={{ '--zoom': zoom, '--sopra': `${bande.sopra * 100}%`, '--lati': `${bande.lati * 100}%` } as object} title={`Trailer di ${film.title}, senza audio`} />}
            {fondali[0] && (
              <div className={s.attesa} data-via={va ? '' : undefined}>
                <Image src={img(fondali[0], 'original')} alt="" fill sizes="100vw" loading="lazy" />
              </div>
            )}
          </motion.div>
        </motion.div>
        {trailer && (
          <button type="button" className={s.audio} data-su={pieno || spento ? '' : undefined} onClick={spento ? () => openTrailer(trailer) : cambiaAudio} aria-pressed={spento ? undefined : audio} tabIndex={pieno || spento ? 0 : -1}>
            {spento ? <Play size={17} aria-hidden /> : audio ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />}
            {spento ? 'Guarda il trailer' : audio ? 'Togli l’audio' : 'Accendi l’audio'}
          </button>
        )}
      </div>
    </section>
  );
}
