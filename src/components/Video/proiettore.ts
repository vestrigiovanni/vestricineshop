import { CARICA, FINITO, Pellicola, VA, type Notizie } from './pellicola';

/**
 * Il proiettore: l'unico modo in cui il sito fa vedere un video di YouTube
 * (24 dicembre 2026, Giovanni: "il player di YouTube non lo voglio vedere mai,
 * i video devono essere degli schermi che si accendono in dissolvenza come ad
 * un museo"). Sta attaccato a un iframe e dice quando lo schermo si può
 * accendere (`suAcceso(true)`) e quando va spento subito (`suAcceso(false)`):
 * chi lo usa tiene una foto dietro al video e sfuma da una all'altro.
 *
 * Il video parte muto, al buio, prima che serva; riparte da solo se il browser
 * lo ferma; e in fondo si spegne prima dei video suggeriti.
 */

/** Dopo tanto senza andare avanti si dà per perso (millisecondi). */
const PIANTATO = 12000;
/** Sotto questa durata è un teaser: si guarda dall'inizio (secondi). */
const CORTO = 35;
/** Quanto resta spento lo schermo prima di tornare all'inizio (millisecondi). */
const SFUMA = 1500;
/** Quanto ci mette lo schermo a spegnersi: prima di un salto si aspetta, se no le scritte si intravedono (millisecondi). */
const SPEGNE = 260;
/** A che velocità va un video che nessuno vede ancora. Tornando a quella giusta YouTube non ci riscrive sopra. */
const PIANO = 0.25;
/** Quanto ci mette l'audio a salire (millisecondi). */
const SALE = 900;

/** Muto, senza comandi, senza annotazioni, senza tastiera: quello che YouTube permette di togliere. */
export const indirizzo = (chiave: string, inizio = 0) =>
  `https://www.youtube-nocookie.com/embed/${chiave}?autoplay=1&mute=1&controls=0&loop=1&playlist=${chiave}&playsinline=1&modestbranding=1&rel=0&iv_load_policy=3&cc_load_policy=0&fs=0&disablekb=1&enablejsapi=1&start=${inizio}`;
export const PERMESSI = 'autoplay; encrypted-media';

export interface Opzioni {
  /** Da che secondo comincia: prima ci sono le sigle. */
  inizio?: number;
  /** Quanti secondi si tagliano in fondo: lì arrivano i video suggeriti. Zero se ci pensa chi lo usa. */
  coda?: number;
  /** Arrivato alla coda torna all'inizio; se no chiama `suFine`. */
  giro?: boolean;
  suAcceso: (acceso: boolean) => void;
  /** Il video è partito, ma non si può ancora vedere. */
  suVa?: () => void;
  suFine?: () => void;
  /** `vietato`: fuori da YouTube non si vede. `piantato`: la rete non ce la fa. */
  suGuasto?: (perche: 'vietato' | 'piantato') => void;
}

export interface Proiettore {
  pellicola: Pellicola;
  comanda: (func: string, args?: unknown[]) => void;
  salta: (secondo: number) => void;
  /** Al rallentatore finché non lo si guarda: pesa un quarto, e il trailer non se ne va prima che qualcuno lo veda. */
  piano: (lento: boolean) => void;
  /** Accende o spegne l'audio nel video che sta andando. Dice se il browser l'ha permesso. */
  audio: (acceso: boolean) => Promise<boolean>;
  chiudi: () => void;
}

export function proiettore(iframe: HTMLIFrameElement, opz: Opzioni): Proiettore {
  const p = new Pellicola(), nato = performance.now();
  const { inizio = 0, coda = 0 } = opz;
  let risponde = false, partito = false, acceso = false, inFondo = false, rotto = false, chiuso = false;
  let ultimo = 0, saltato = 0, salto = 0, sfuma = 0, sale = 0, prova = 0, ritmo = 1;
  p.mosso = nato;

  const spedisci = (cosa: object) => iframe.contentWindow?.postMessage(JSON.stringify(cosa), '*');
  // Un comando prima che il lettore sia pronto lo rompe ("isExternalMethodAvailable is not a function").
  const comanda = (func: string, args: unknown[] = []) => { if (risponde && !chiuso) spedisci({ event: 'command', func, args }); };
  // Da muto YouTube accende i sottotitoli automatici ("[singing]"), e li riaccende ogni volta che riparte: via.
  const senzaScritte = () => { comanda('unloadModule', ['captions']); comanda('unloadModule', ['cc']); };
  const giudica = () => {
    const ora = !chiuso && !rotto && !inFondo && !document.hidden && p.pulita(performance.now());
    // Lo schermo si spegne in dissolvenza, ma se YouTube si è fermato i suoi tasti ci sono già (cambiando
    // scheda, per esempio: al ritorno si vedevano per 0,2 secondi). Allora il video sparisce di colpo.
    if (ora) iframe.style.opacity = ''; else if (document.hidden || p.stato !== VA) iframe.style.opacity = '0';
    if (ora !== acceso) { acceso = ora; if (ora) senzaScritte(); opz.suAcceso(ora); }
  };
  const salta = (secondo: number) => {
    const eraAcceso = acceso;
    const vai = () => { saltato = performance.now(); inFondo = false; p.salta(secondo, saltato); comanda('seekTo', [secondo, true]); comanda('playVideo'); };
    p.salta(secondo, performance.now());
    giudica();
    clearTimeout(salto);
    // Trascinando la barra i salti sono tanti: vale l'ultimo.
    if (eraAcceso || salto) salto = window.setTimeout(() => { salto = 0; vai(); }, SPEGNE); else vai();
  };
  const guasto = (perche: 'vietato' | 'piantato') => { if (rotto) return; rotto = true; giudica(); opz.suGuasto?.(perche); };

  const piano = (lento: boolean) => {
    const nuovo = lento ? PIANO : 1;
    if (nuovo === ritmo) return;
    ritmo = nuovo;
    if (partito) comanda('setPlaybackRate', [ritmo]);
  };

  const ascolta = (e: MessageEvent) => {
    if (e.source !== iframe.contentWindow || typeof e.data !== 'string') return;
    let info: Notizie | undefined;
    try { info = JSON.parse(e.data).info; } catch { return; }
    risponde = true;
    if (!info || typeof info !== 'object') return;
    const prima = p.stato;
    p.senti(info, performance.now());
    if (p.vietato) { guasto('vietato'); return; }
    if (p.stato === VA && prima !== VA) senzaScritte();
    if (p.stato === VA && !partito) {
      partito = true;
      if (inizio && p.durata && p.durata < CORTO) salta(0);
      if (ritmo !== 1) comanda('setPlaybackRate', [ritmo]);
      opz.suVa?.();
    }
    // Se si ferma, YouTube ci scrive sopra: si copre adesso, non al prossimo giro.
    giudica();
  };

  const giro = () => {
    const ora = performance.now();
    if (!risponde) spedisci({ event: 'listening', id: 'vestri' });
    if (document.hidden) { p.mosso = ora; return; }
    if (rotto) return;
    if (ora - p.mosso > PIANTATO) { guasto('piantato'); return; }
    if (coda && !inFondo && partito && ora - saltato > 3000 && p.durata > coda * 2 && p.durata - p.tempo < coda) {
      inFondo = true;
      if (opz.giro) sfuma = window.setTimeout(() => salta(p.durata < CORTO ? 0 : inizio), SFUMA);
      else opz.suFine?.();
    }
    // Il browser può fermarlo mentre si scorre o tornando sulla pagina, e da solo non riparte.
    const fermo = p.stato !== VA && p.stato !== CARICA;
    if (!inFondo && !prova && (fermo || ora - p.mosso > 4000) && ora - ultimo > 1000) {
      ultimo = ora;
      if (p.stato === FINITO && opz.giro) salta(inizio); else comanda('playVideo');
    }
    giudica();
  };
  const torna = () => { if (!document.hidden) p.torna(performance.now()); giudica(); };

  const audio = (su: boolean) => new Promise<boolean>(fatto => {
    clearInterval(sale); clearTimeout(prova); prova = 0;
    if (!su) { comanda('mute'); fatto(true); return; }
    // L'audio sale piano, come le luci.
    let v = 0;
    comanda('setVolume', [0]); comanda('unMute'); comanda('playVideo');
    sale = window.setInterval(() => { v = Math.min(100, v + 10); comanda('setVolume', [v]); if (v === 100) clearInterval(sale); }, SALE / 10);
    prova = window.setTimeout(() => {
      prova = 0;
      if (p.stato === VA && !p.muto) { fatto(true); return; }
      // Il browser l'ha fermato: meglio muto che in pausa.
      clearInterval(sale);
      comanda('mute'); comanda('playVideo');
      fatto(false);
    }, SALE);
  });

  const passo = window.setInterval(giro, 200);
  window.addEventListener('message', ascolta);
  document.addEventListener('visibilitychange', torna);
  window.addEventListener('pageshow', torna);
  giro();
  return {
    pellicola: p, comanda, salta, piano, audio,
    chiudi: () => {
      chiuso = true;
      clearInterval(passo); clearInterval(sale); clearTimeout(sfuma); clearTimeout(salto); clearTimeout(prova);
      window.removeEventListener('message', ascolta);
      document.removeEventListener('visibilitychange', torna);
      window.removeEventListener('pageshow', torna);
      giudica();
    },
  };
}
