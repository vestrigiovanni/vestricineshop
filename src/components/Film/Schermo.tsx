'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { preconnect } from 'react-dom';
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform, type MotionValue } from 'motion/react';
import { Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useTrailer } from '@/context/TrailerContext';
import type { DatiPagina } from '@/services/paginaFilm';
import { img } from '../Home/shared';
import { SCRITTE } from '../Video/pellicola';
import { useProiettore } from '../Video/useProiettore';
import Quadri from './Quadri';
import { morbido, stringi, useMollaPigra, useScorrimento, useTratto, type Tatto } from './scorrimento';
import s from './Schermo.module.css';

/** Quanto si sta al massimo davanti al logo (millisecondi). Se il trailer non è ancora pulito la pagina si apre su un fotogramma, e lui ci si accende sopra appena YouTube ha tolto le sue scritte. */
const ATTESA = 4500;
/** Il tempo si conta da quando si entra nel sito, non da quando parte il codice (su Safari sono due secondi in più); ma il logo si accende almeno per tanto così. */
const MINIMO = 2000;
/** Se neanche il fotogramma arriva, dopo altrettanto si apre lo stesso. */
const COMUNQUE = 2500;
/** Si taglia la testa del trailer (secondi): sono le sigle delle case di produzione. */
const INIZIO = 15;
/** E la coda, coi cartelli delle date e i video suggeriti: lì arrivano i quadri. */
const CODA = 9;
/** Sotto questa durata è un teaser: non c'è niente da tagliare. */
const CORTO = 35;
/** Quanto ci mettono i quadri a coprire il video (Quadri.module.css). */
const COPERTO = 3600;
/** Quanto buio c'è sopra al film dove si legge. */
const BUIO = 0.36;

/** Il finale: da quando si affaccia a quando finisce la pagina. */
const FERMO = (top: number, h: number, vh: number): [number, number] => [top - vh * 0.35, top + h - vh];
/** A che punto il trailer è tutto suo: l'ultimo tratto è solo da guardare. */
const PIENO = 0.88;
const TELEFONO_IN_PIEDI = '(max-width: 860px) and (orientation: portrait)';

/**
 * Il trailer dietro a tutta la pagina, come nella scheda film di VestriCinema V2
 * (Giovanni, 23 dicembre 2026). È uno solo per tutta la pagina: dietro al logo è
 * un'aura che si perde nel nero, dietro ai giorni e al racconto si abbassa
 * perché si legga, e in fondo le luci della pagina si spengono e resta lui, con
 * l'audio da accendere. Sul telefono in piedi, in fondo, si stringe fino a
 * vedersi intero; girando il telefono riempie lo schermo. Quando finisce, al suo
 * posto si compone un mosaico di fotogrammi.
 *
 * Va alla sua velocità: rallentato, YouTube ripete i fotogrammi e va a scatti.
 */
export default function Schermo({ dati, tatto, finale, spento, aperta, carico, onPronto, onPieno }: {
  dati: DatiPagina;
  tatto: Tatto;
  /** Il vuoto in fondo alla pagina dove il trailer resta solo. */
  finale: RefObject<HTMLElement | null>;
  spento: boolean;
  /** La pagina è già aperta: vero anche prima del film, per chi ha saltato l'attesa. */
  aperta: boolean;
  /** Quanto è pronto il film, da 0 a 1: accende il logo (Apertura.tsx). */
  carico: MotionValue<number>;
  /** Dietro c'è qualcosa da vedere: la pagina si può aprire. */
  onPronto: () => void;
  onPieno: (pieno: boolean) => void;
}) {
  const { film, trailers, fondali, luce } = dati;
  const trailer = trailers.length > 0;
  preconnect('https://www.youtube-nocookie.com');
  const root = useRef<HTMLDivElement>(null);
  const { y, sonda } = useScorrimento();
  const { openTrailer } = useTrailer();
  // Nessun trailer si vede, o la rete non ce la fa: restano i fotogrammi.
  const [niente, setNiente] = useState(false);
  const { iframe, chiaveReact, quale, acceso, va, lettore } = useProiettore(trailers, { inizio: INIZIO, suNiente: () => setNiente(true) });
  const bande = dati.bande[quale] ?? { sopra: 0, lati: 0 };
  const sala = { chiavi: trailers, titolo: film.title, foto: img(fondali[0] || film.backdrop_path, 'w1280') };
  const [pieno, setPieno] = useState(false);
  const inFondo = useRef(false);

  const [audio, setAudio] = useState(false);
  const [barra, setBarra] = useState(false);
  const via = useRef(0);
  const mostra = useCallback(() => { setBarra(true); clearTimeout(via.current); via.current = window.setTimeout(() => setBarra(false), 4000); }, []);
  useEffect(() => () => clearTimeout(via.current), []);

  // ─── Quando si vede ───
  // Prima il nero, poi il film; finito il film, il mosaico dei fotogrammi. Senza
  // trailer, o finché non è pulito, un fotogramma intero: il video è uno schermo
  // che ci si accende sopra, e se si ferma si rispegne (Video/proiettore.ts).
  const [fase, setFase] = useState<'attesa' | 'film' | 'quadri'>(trailer && !spento ? 'attesa' : 'quadri');
  // La prima volta che lo schermo si accende.
  if (acceso && fase !== 'film') setFase('film');
  const [conFoto, setConFoto] = useState(!fondali.length);
  const [finito, setFinito] = useState(false);
  const [riparte, setRiparte] = useState(false);
  const [montato, setMontato] = useState(true);
  const [prepara, setPrepara] = useState(false);
  // Chi salta l'attesa trova un fotogramma, non il nero.
  useEffect(() => {
    if (fase !== 'attesa') return;
    const entrato = performance.now();
    const resta = entrato < ATTESA ? Math.max(MINIMO, ATTESA - entrato) : ATTESA;
    const t = setTimeout(() => setFase('quadri'), aperta || niente ? 0 : resta);
    return () => clearTimeout(t);
  }, [fase, aperta, niente]);
  useEffect(() => {
    if (fase !== 'quadri' || conFoto) return;
    const t = setTimeout(() => setConFoto(true), COMUNQUE);
    return () => clearTimeout(t);
  }, [fase, conFoto]);
  useEffect(() => {
    if (fase !== 'film' || finito) return;
    const giro = setInterval(() => {
      const { tempo = 0, durata = 0 } = lettore.current?.pellicola ?? {};
      if (!durata || !tempo) return;
      const manca = durata - tempo;
      if (manca < 25) setPrepara(true);
      // Chi lo sta guardando in fondo, o lo ascolta, ne vede di più; ma non i video suggeriti.
      if (manca < (durata < CORTO || inFondo.current || audio ? 4 : CODA)) setFinito(true);
    }, 250);
    return () => clearInterval(giro);
  }, [fase, finito, audio, lettore]);
  // Coperto dai quadri, il video si toglie: non consuma batteria per niente.
  useEffect(() => {
    if (!finito || riparte) return;
    const t = setTimeout(() => { setMontato(false); setAudio(false); }, COPERTO);
    return () => clearTimeout(t);
  }, [finito, riparte]);
  // Quando riparte, i quadri restano finché lo schermo non si riaccende.
  if (riparte && acceso) { setFinito(false); setRiparte(false); }
  const vai = (secondo: number) => lettore.current?.salta(secondo);
  // «Dall'inizio» riparte da zero, sigle comprese; «Rivedi il trailer», dal mosaico, da dove comincia
  // quando si apre la pagina (Giovanni, 23 dicembre 2026).
  const daCapo = () => {
    if (!finito) { vai(0); return; }
    // Se il video è ancora sotto ai quadri torna indietro lui, se no rinasce.
    vai(INIZIO);
    setAudio(false);
    setMontato(true);
    setRiparte(true);
  };

  // ─── Il caricamento ───
  // Corre subito e rallenta, finché il video non parte; da lì si sa quanto manca.
  const pronto = fase === 'film' || (fase === 'quadri' && conFoto);
  useEffect(() => {
    if (pronto) { onPronto(); const a = animate(carico, 1, { duration: 0.35 }); return () => a.stop(); }
    const a = va ? animate(carico, 0.95, { duration: SCRITTE / 1000, ease: 'linear' }) : animate(carico, 0.85, { duration: ATTESA / 1000, ease: [0.2, 0.5, 0.4, 1] });
    return () => a.stop();
  }, [pronto, va, carico, onPronto]);

  // ─── Quanto è grande ───
  // Le bande nere già dentro al video vanno fuori dallo schermo, e dove fa da
  // sfondo anche i bordi, dove YouTube scrive.
  const nere = Math.max(bande.sopra, bande.lati);
  const largo = Math.max(1.3, 1.1 / (1 - 2 * nere)), giusto = nere ? 1.008 / (1 - 2 * nere) : 1;
  const misure = useRef({ vh: 800, fine: giusto, su: 0 });
  const rifai = useMotionValue(0);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const misura = () => {
      const vh = sonda.current?.offsetHeight || innerHeight, alto = el.offsetHeight;
      const inPiedi = matchMedia(TELEFONO_IN_PIEDI).matches;
      // In piedi finisce largo quanto lo schermo, un po' sopra la metà: sotto ci sta l'audio.
      misure.current = { vh, fine: inPiedi ? el.offsetWidth / Math.max(el.offsetWidth, (alto * 16) / 9) : giusto, su: inPiedi ? vh * 0.44 - alto / 2 : 0 };
      rifai.set(rifai.get() + 1);
    };
    misura();
    const ro = new ResizeObserver(misura);
    ro.observe(el);
    return () => ro.disconnect();
  }, [giusto, rifai, sonda]);

  const p = useTratto(finale, FERMO);
  const e = useTransform(p, v => morbido(v / PIENO));
  const scale = useTransform(() => { rifai.get(); return largo * (misure.current.fine / largo) ** e.get(); });
  const lx = useMollaPigra(tatto.x), ly = useMollaPigra(tatto.y);
  const vicino = () => 1 - stringi(y.get() / misure.current.vh);
  const x = useTransform(() => lx.get() * 22 * vicino());
  const yy = useTransform(() => { rifai.get(); return ly.get() * 16 * vicino() + misure.current.su * e.get(); });

  // ─── Quanta luce ───
  // Prima che salgano i giorni il film si abbassa; nel finale torna su, e se ne va anche il velo ai bordi.
  const buio = useTransform(() => { rifai.get(); return BUIO * stringi((y.get() / misure.current.vh - 0.08) / 0.5) * (1 - stringi(e.get() * 1.6)); });
  const velo = useTransform(e, v => 1 - v);
  const intorno = useTransform(e, v => stringi((v - 0.35) / 0.5));

  // ─── L'audio ───
  // Si accende nel video che sta già andando. Se il browser non lo permette si
  // apre il trailer a sala buia (VideoPlayerModal). Una volta acceso
  // resta acceso anche tornando su, e il tasto per toglierlo segue la pagina.
  const cambiaAudio = async () => {
    if (audio) { lettore.current?.audio(false); setAudio(false); return; }
    if (!va) { openTrailer(sala); return; }
    setAudio(true);
    if (!await lettore.current?.audio(true)) { setAudio(false); openTrailer(sala); }
  };
  useMotionValueEvent(e, 'change', v => {
    const ora = v > 0.82;
    if (ora !== inFondo.current) { inFondo.current = ora; setPieno(ora); onPieno(ora); if (ora) mostra(); }
  });

  // ─── I comandi ───
  // Un tocco sul film mostra la barra per qualche secondo; arrivando in fondo si
  // affaccia da sola, così si sa che c'è.
  const [punto, setPunto] = useState({ tempo: 0, durata: 0 });
  const conBarra = pieno && barra && !spento && fase === 'film' && !finito;
  useEffect(() => {
    if (!conBarra) return;
    const leggi = () => { const { tempo = 0, durata = 0 } = lettore.current?.pellicola ?? {}; setPunto({ tempo, durata }); };
    leggi();
    const t = setInterval(leggi, 250);
    return () => clearInterval(t);
  }, [conBarra, lettore]);

  const segue = audio && !pieno && !finito;
  const dice = finito ? 'Rivedi il trailer' : spento || fase === 'quadri' ? 'Guarda il trailer' : audio ? 'Togli l’audio' : 'Accendi l’audio';

  return (
    <>
    <div ref={root} className={s.schermo} data-guarda={pieno && fase === 'film' ? 'film' : ''} data-pieno={pieno ? '' : undefined}>
      <div className={s.film} data-su={fase !== 'attesa' ? '' : undefined} aria-hidden>
        {luce.sfondo && <motion.div className={s.intorno} style={{ backgroundImage: `url(${luce.sfondo})`, opacity: intorno }} />}
        {trailer && montato && !niente && !spento && (
          <motion.div className={s.video} style={{ x, y: yy, scale }} data-acceso={acceso ? '' : undefined}>
            <iframe key={chiaveReact} {...iframe} style={{ clipPath: `inset(${bande.sopra * 100}% ${bande.lati * 100}%)` }} title={`Trailer di ${film.title}, senza audio`} />
          </motion.div>
        )}
        <Quadri foto={fondali} intero={fase === 'quadri' || (fase === 'film' && !acceso)} mosaico={finito || (fase === 'quadri' && pieno)} prepara={prepara || (fase === 'quadri' && (!trailer || spento))} svelto={fase === 'film'} mosso={!spento} onPronto={() => setConFoto(true)} />
        <motion.div className={s.velo} style={{ opacity: velo }} />
      </div>
      <motion.div className={s.buio} style={{ opacity: buio }} aria-hidden />
      {trailer && pieno && !spento && <div className={s.tocca} onClick={() => (barra ? setBarra(false) : mostra())} aria-hidden />}
      {trailer && !spento && fase === 'film' && (
        <div className={s.barra} data-su={conBarra ? '' : undefined}>
          <button type="button" onClick={() => { daCapo(); mostra(); }} tabIndex={conBarra ? 0 : -1}><RotateCcw size={17} aria-hidden /> Dall’inizio</button>
          <input type="range" min={0} max={Math.max(1, Math.floor(punto.durata))} step={1} value={Math.floor(punto.tempo)} aria-label="A che punto è il trailer" aria-valuetext={minuti(punto.tempo)} tabIndex={conBarra ? 0 : -1}
            style={{ '--fatto': `${(punto.tempo / Math.max(1, punto.durata)) * 100}%` } as object}
            onChange={ev => { const v = Number(ev.target.value); vai(v); setPunto(q => ({ ...q, tempo: v })); mostra(); }} />
          <span>{minuti(punto.tempo)} / {minuti(punto.durata)}</span>
        </div>
      )}
    </div>
    {/* Fuori dallo strato del film: con l'audio acceso si deve premere anche sopra ai testi. */}
    {trailer && (
      <button type="button" className={s.audio} data-su={pieno || segue ? '' : undefined} data-segue={segue ? '' : undefined} aria-label={dice} onClick={spento || fase === 'quadri' ? () => openTrailer(sala) : finito ? daCapo : cambiaAudio} aria-pressed={spento || finito || fase === 'quadri' ? undefined : audio} tabIndex={pieno || segue ? 0 : -1}>
        {finito ? <RotateCcw size={17} aria-hidden /> : spento || fase === 'quadri' ? <Play size={17} aria-hidden /> : audio ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />}
        <span>{dice}</span>
      </button>
    )}
    </>
  );
}

const minuti = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
