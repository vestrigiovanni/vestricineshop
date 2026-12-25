/**
 * Quando un video di YouTube si può far vedere. YouTube non lascia togliere le
 * sue scritte: ogni volta che il video parte, riparte o salta, per quattro
 * secondi ci disegna sopra il titolo e il tasto di pausa; se si ferma a
 * caricare ci mette una rotellina. E non avvisa quando le ha tolte. Qui si
 * tiene il conto: il video è pulito solo se va da abbastanza tempo senza
 * essersi mai interrotto.
 *
 * Solo conti, niente pagina: si prova coi test (`pellicola.test.ts`).
 */

/** Gli stati del lettore di YouTube. */
export const FINITO = 0, VA = 1, CARICA = 3;
/** Quanto restano le scritte, con un po' di margine (millisecondi). Misurato in Firefox il 24 dicembre 2026: fra 3,4 e 4,3 secondi, da ogni ripartenza. */
export const SCRITTE = 4600;

/** Quello che YouTube racconta di sé, un pezzo per volta. */
export interface Notizie {
  currentTime?: number;
  duration?: number;
  playerState?: number;
  muted?: boolean;
  videoData?: { errorCode?: unknown };
}

export class Pellicola {
  tempo = 0;
  durata = 0;
  stato = -1;
  muto = true;
  /** YouTube non lo fa vedere: al suo posto c'è un cartello. */
  vietato = false;
  /** L'ultima volta che il video è andato avanti. */
  mosso = 0;
  /** Da quando va senza interruzioni; 0 se non va. */
  private dal = 0;
  /** Da quando lo si guarda: chi torna sulla pagina aspetta di vederlo muoversi. */
  private visto = 0;

  senti(n: Notizie, ora: number) {
    if (n.videoData?.errorCode) this.vietato = true;
    if (typeof n.duration === 'number' && n.duration > 0) this.durata = n.duration;
    if (typeof n.muted === 'boolean') this.muto = n.muted;
    if (typeof n.currentTime === 'number' && n.currentTime !== this.tempo) { this.tempo = n.currentTime; this.mosso = ora; }
    if (typeof n.playerState === 'number') {
      if (n.playerState !== VA) this.dal = 0;
      else if (!this.dal) this.dal = ora;
      this.stato = n.playerState;
    }
  }

  /** Un salto: le scritte tornano, anche se lo stato non cambia. */
  salta(secondo: number, ora: number) {
    this.tempo = secondo;
    this.mosso = ora;
    this.dal = this.stato === VA ? ora : 0;
  }

  /** Si torna sulla pagina: intanto il browser può averlo fermato. */
  torna(ora: number) { this.visto = ora; }

  pulita(ora: number): boolean {
    return !this.vietato && this.stato === VA && this.dal > 0 && ora - this.dal >= SCRITTE && this.mosso > this.visto;
  }
}
