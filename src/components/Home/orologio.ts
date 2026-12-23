/**
 * L'orologio di "Oggi": che ora segna fra uno spettacolo e l'altro. Solo
 * conti, senza DOM (coi test).
 */

/** Il tratto, fra un film e il successivo, in cui l'orologio corre: prima e dopo sta fermo sull'ora del film. */
const PARTE = 0.42, CORRE = 0.42;

/** "22:30" → minuti. Gli orari salgono sempre: dopo mezzanotte si passa al giorno dopo. */
export function minutiDi(orari: string[]): number[] {
  let prima = -1;
  return orari.map(o => {
    const [h, m] = o.split(':').map(Number);
    let t = h * 60 + m;
    while (t < prima) t += 1440;
    return (prima = t);
  });
}

export const scrivi = (minuti: number) => {
  const m = ((Math.round(minuti) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/**
 * `y` è la linea di mezzo dello schermo, `centri` i centri delle immagini
 * nella pagina. Dice l'ora da scrivere e quale film è acceso. Senza movimento
 * (`corre` falso) l'ora salta da un film all'altro.
 */
export function leggiOrologio(y: number, centri: number[], minuti: number[], corre = true): { ora: string; film: number } {
  const n = Math.min(centri.length, minuti.length);
  if (n < 2) return { ora: scrivi(minuti[0] ?? 0), film: 0 };
  let i = 0;
  while (i < n - 2 && y > centri[i + 1]) i++;
  const t = (y - centri[i]) / Math.max(centri[i + 1] - centri[i], 1);
  const u = Math.min(1, Math.max(0, (t - PARTE) / CORRE));
  const film = u > 0.5 ? i + 1 : i;
  if (!corre) return { ora: scrivi(minuti[film]), film };
  return { ora: scrivi(minuti[i] + (minuti[i + 1] - minuti[i]) * u * u * (3 - 2 * u)), film };
}
