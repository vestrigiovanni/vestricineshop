/**
 * Da che parte pende il telefono (23 dicembre 2026): la luce del logo scivola
 * verso il lato basso, come se avesse un peso.
 *
 * Non si usano `beta` e `gamma` così come arrivano: col telefono quasi dritto
 * davanti agli occhi `gamma` salta da -90 a 90. Se ne ricava dov'è l'alto vero
 * rispetto allo schermo, che non salta mai, e da lì i due angoli.
 */

export interface Verso { x: number; y: number }

const RAD = Math.PI / 180;
/** Di quanti gradi si deve inclinare per arrivare in fondo alla corsa. */
const CORSA = 17;
/** In quanto tempo (millisecondi) la posizione in cui si tiene il telefono diventa quella di riposo. */
const ABITUDINE = 5000;

/** I due angoli dello schermo, in gradi: di lato (positivo: scende il lato destro) e in piedi (positivo: si alza). */
export function angoli(beta: number, gamma: number, giro = 0): Verso {
  const b = beta * RAD, g = gamma * RAD, r = giro * RAD;
  const dx = Math.cos(b) * Math.sin(g), dy = -Math.sin(b), dz = Math.cos(b) * Math.cos(g);
  // Dal telefono allo schermo, che può essere girato in orizzontale.
  const sx = dx * Math.cos(r) - dy * Math.sin(r), sy = dx * Math.sin(r) + dy * Math.cos(r);
  return { x: Math.asin(Math.max(-1, Math.min(1, sx))) / RAD, y: Math.atan2(-sy, dz) / RAD };
}

const giraMeno = (d: number) => ((d + 540) % 360) - 180;
const limita = (v: number) => Math.max(-1, Math.min(1, v));

/**
 * Dagli angoli al verso della luce, da -1 a 1, contando da come si tiene il
 * telefono e non da un piano ideale: chi legge a letto parte dal centro anche lui.
 */
export function creaPendenza() {
  let riposo: Verso | null = null, prima = 0;
  return (a: Verso, ora: number): Verso => {
    if (!riposo) { riposo = { ...a }; prima = ora; }
    const k = 1 - Math.exp(-Math.min(200, ora - prima) / ABITUDINE);
    prima = ora;
    const dx = a.x - riposo.x, dy = giraMeno(a.y - riposo.y);
    riposo.x += dx * k; riposo.y += dy * k;
    return { x: limita(dx / CORSA), y: limita(dy / CORSA) };
  };
}

type ConPermesso = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> };

/**
 * Ascolta l'inclinazione finché `el` è sullo schermo. L'iPhone la dà solo col
 * permesso, e lo chiede solo dopo un tocco: si domanda al primo tocco vero sul
 * logo (non a chi sta scorrendo), una volta. Se è già stato dato parte da sé;
 * se si dice di no resta il dito.
 */
export function ascoltaPendenza(el: HTMLElement, onVerso: (v: Verso) => void): () => void {
  if (typeof DeviceOrientationEvent === 'undefined' || !matchMedia('(pointer: coarse)').matches) return () => {};
  const chiedi = (DeviceOrientationEvent as ConPermesso).requestPermission?.bind(DeviceOrientationEvent);
  let concesso = !chiedi, inVista = false, attivo = false, finito = false;
  let segui = creaPendenza();

  const muove = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    const giro = screen.orientation?.angle ?? (window as { orientation?: number }).orientation ?? 0;
    onVerso(segui(angoli(e.beta, e.gamma, giro), performance.now()));
  };
  const regola = () => {
    const serve = concesso && inVista && !finito;
    if (serve === attivo) return;
    attivo = serve;
    if (serve) { segui = creaPendenza(); addEventListener('deviceorientation', muove); }
    else { removeEventListener('deviceorientation', muove); onVerso({ x: 0, y: 0 }); }
  };
  const rigira = () => { segui = creaPendenza(); };
  const risposta = (r: string) => { el.removeEventListener('click', tocco); concesso = r === 'granted'; regola(); };
  const tocco = () => { chiedi?.().then(risposta, () => {}); };

  const io = new IntersectionObserver(([v]) => { inVista = v.isIntersecting; regola(); });
  io.observe(el);
  addEventListener('orientationchange', rigira);
  if (chiedi) {
    el.addEventListener('click', tocco);
    // Senza un tocco l'iPhone risponde solo se il permesso c'è già; se no rifiuta, senza mostrare niente.
    chiedi().then(risposta, () => {});
  }
  return () => {
    finito = true;
    removeEventListener('deviceorientation', muove);
    io.disconnect();
    removeEventListener('orientationchange', rigira);
    el.removeEventListener('click', tocco);
  };
}
