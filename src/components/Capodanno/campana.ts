'use client';

/**
 * La campana, suonata dal browser e non registrata: le parziali di una campana
 * vera (ronzio, prima, terza minore, quinta, nominale), ognuna doppia e appena
 * stonata perché batta, il colpo del battaglio e la piazza intorno.
 */
let ctx: AudioContext | null = null, uscita: GainNode | null = null;

/** [rapporto con la nota, forza, secondi di coda] */
const PARZIALI: [number, number, number][] = [
  [0.5, 0.42, 9], [1, 0.55, 6.5], [1.19, 0.5, 5], [1.5, 0.2, 3.6], [2, 0.6, 4.2], [2.52, 0.18, 2], [2.99, 0.22, 1.7], [4.07, 0.16, 1.1], [5.24, 0.09, 0.7], [6.6, 0.05, 0.4],
];
const NOTA = 174.6;

function piazza(c: AudioContext): ConvolverNode {
  const n = Math.floor(c.sampleRate * 3.2), b = c.createBuffer(2, n, c.sampleRate);
  for (let k = 0; k < 2; k++) {
    const d = b.getChannelData(k);
    let basso = 0;
    for (let i = 0; i < n; i++) { const t = i / n; basso += ((Math.random() * 2 - 1) - basso) * (0.5 - 0.42 * t); d[i] = basso * (1 - t) ** 3.2; }
    // Tre facciate che rimandano il colpo.
    for (const [ms, g] of [[61, 0.5], [113, 0.34], [187, 0.22]]) { const i = Math.floor((ms + k * 9) * c.sampleRate / 1000); for (let j = 0; j < 60; j++) d[i + j] += g * (1 - j / 60); }
  }
  const v = c.createConvolver(); v.buffer = b;
  return v;
}

/** Va chiamata da un tocco: i browser non fanno suonare una pagina da sola. */
export async function accendi(): Promise<boolean> {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      const freno = ctx.createDynamicsCompressor(), eco = piazza(ctx), quanta = ctx.createGain();
      uscita = ctx.createGain(); uscita.gain.value = 0.5; quanta.gain.value = 0.5;
      uscita.connect(freno); uscita.connect(eco).connect(quanta).connect(freno); freno.connect(ctx.destination);
    }
    await ctx.resume();
    return ctx.state === 'running';
  } catch { return false; }
}

export function spegni() { void ctx?.suspend(); }

export function rintocco(forza = 1) {
  if (!ctx || !uscita || ctx.state !== 'running') return;
  const c = ctx, t = c.currentTime + 0.01;
  const colpo = c.createGain(); colpo.gain.value = 0.42 * forza; colpo.connect(uscita);
  for (const [r, g, coda] of PARZIALI) {
    for (const verso of [-1, 1]) {
      const o = c.createOscillator(), v = c.createGain();
      o.frequency.value = NOTA * r + verso * (0.22 + r * 0.16);
      v.gain.setValueAtTime(0, t);
      v.gain.linearRampToValueAtTime(g / 2, t + 0.004 + 0.02 / r);
      v.gain.exponentialRampToValueAtTime(0.0001, t + coda);
      o.connect(v).connect(colpo); o.start(t); o.stop(t + coda + 0.05);
    }
  }
  const b = c.createBuffer(1, Math.floor(c.sampleRate * 0.05), c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 6;
  const n = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain();
  n.buffer = b; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.8; v.gain.value = 0.7;
  n.connect(f).connect(v).connect(colpo); n.start(t);
}
