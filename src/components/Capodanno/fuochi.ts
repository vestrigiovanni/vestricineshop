'use client';

/**
 * I fuochi d'artificio: punti, come i giorni dell'anno. Pochi e disegnati a
 * mano su un foglio a risoluzione normale, così vanno anche senza scheda
 * grafica. Quando l'ultimo si spegne il foglio resta fermo e non costa più niente.
 */
interface Punto { x: number; y: number; vx: number; vy: number; r: number; vita: number; dura: number; tinta: string }

const TINTE = ['#f7c98a', '#ffe6bd', '#f1a39e', '#cff2ea', '#f7c98a'];

/** `scoppi` fuochi, uno `ogni` tanti secondi. Restituisce come fermarli. */
export function spara(foglio: HTMLCanvasElement, { scoppi = 5, quanti = 70, ogni = 0.55 } = {}): () => void {
  const c = foglio.getContext('2d');
  if (!c) return () => {};
  const L = foglio.clientWidth, H = foglio.clientHeight, lato = Math.min(L, H);
  foglio.width = L; foglio.height = H;
  let punti: Punto[] = [], raf = 0, prima = 0, passati = 0, fatti = 0;

  const scoppia = (i: number) => {
    const x = L * [0.5, 0.24, 0.77, 0.38, 0.64, 0.16, 0.86][i % 7], y = H * [0.3, 0.36, 0.26, 0.2, 0.42, 0.22, 0.34][i % 7], forza = lato * (i ? 0.42 : 0.62);
    for (let k = 0; k < quanti; k++) {
      // Due gusci, come nei fuochi veri: uno fuori netto e uno dentro più lento.
      const a = (k / quanti) * Math.PI * 2 + i, f = forza * (k % 3 ? 0.9 + Math.random() * 0.12 : 0.35 + Math.random() * 0.3);
      punti.push({ x, y, vx: Math.cos(a) * f, vy: Math.sin(a) * f, r: Math.max(1.4, lato * 0.0042) * (0.6 + Math.random() * 0.8), vita: 0, dura: 1.5 + Math.random() * 1.3, tinta: TINTE[(i + (k % 3 ? 0 : 1)) % TINTE.length] });
    }
  };

  const passo = (ora: number) => {
    const dt = Math.min(0.05, prima ? (ora - prima) / 1000 : 0.016); prima = ora; passati += dt;
    while (fatti < scoppi && passati >= fatti * ogni) scoppia(fatti++);
    c.clearRect(0, 0, L, H);
    const attrito = Math.exp(-2.1 * dt);
    punti = punti.filter(p => (p.vita += dt) < p.dura);
    for (const p of punti) {
      p.vx *= attrito; p.vy = p.vy * attrito + lato * 0.16 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      const q = p.vita / p.dura;
      c.globalAlpha = q < 0.6 ? 1 : (1 - q) / 0.4; c.fillStyle = p.tinta;
      // Tre punti in fila: la scia di una scintilla, senza sfocature.
      for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(p.x - p.vx * 0.022 * k, p.y - p.vy * 0.022 * k, p.r * (1 - k * 0.27), 0, 7); c.fill(); }
    }
    if (punti.length || fatti < scoppi) raf = requestAnimationFrame(passo);
    else c.clearRect(0, 0, L, H);
  };
  raf = requestAnimationFrame(passo);
  return () => { cancelAnimationFrame(raf); c.clearRect(0, 0, L, H); };
}
