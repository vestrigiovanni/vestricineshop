/**
 * La trama striminzita della pagina del film: le prime frasi di quella vera,
 * intere, finché ci stanno. Non si riscrive e non si riassume niente.
 */

/** Un punto che non chiude una frase: iniziali ("J. F. Kennedy") e abbreviazioni. */
const NON_FINE = /(?:^|[\s(«“"'’.])(?:\p{Lu}|dott|dr|sig|sigg|prof|ing|avv|on|mr|mrs|ms|st|jr|sr|ecc|vs|es|art|vol|cap|pag|ca|gen|col|cap|ten|s)\.$/iu;

export function frasi(testo: string): string[] {
  const pulito = testo.replace(/\s+/g, ' ').trim();
  const trovate: string[] = [];
  let inizio = 0;
  // Una frase finisce con . ! ? … (più le virgolette di chiusura), uno spazio e una maiuscola.
  for (const m of pulito.matchAll(/[.!?…]+[»”"’)]*(?=\s+[«“"'‘(]?[\p{Lu}\d])/gu)) {
    const fine = m.index + m[0].length;
    if (/^\.$/.test(m[0]) && NON_FINE.test(pulito.slice(inizio, fine))) continue;
    trovate.push(pulito.slice(inizio, fine).trim());
    inizio = fine;
  }
  const resto = pulito.slice(inizio).trim();
  if (resto) trovate.push(resto);
  return trovate;
}

export function tramaBreve(testo: string | null | undefined, max = 230): string {
  const tutte = frasi(testo || '');
  if (!tutte.length) return '';
  let breve = tutte[0];
  for (const f of tutte.slice(1)) {
    if (`${breve} ${f}`.length > max) break;
    breve += ` ${f}`;
  }
  if (breve.length <= max * 1.35) return breve;
  // Una prima frase lunghissima si ferma a una virgola, o a una parola intera.
  const taglio = breve.slice(0, max);
  const virgola = Math.max(taglio.lastIndexOf(', '), taglio.lastIndexOf('; '), taglio.lastIndexOf(': '));
  const dove = virgola > max * 0.6 ? virgola : taglio.lastIndexOf(' ');
  return `${taglio.slice(0, dove).replace(/[\s,;:–-]+$/, '')}…`;
}
