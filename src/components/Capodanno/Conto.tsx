'use client';

import Numero from './Numero';
import { SPARISCE, manca, mancaDetto } from './notte';
import { useOrologio } from './orologio';
import s from './Capodanno.module.css';

/** Quanto manca all'una di notte, scritto piccolo. */
export function Conto({ server }: { server: number }) {
  return <time className={s.contoPiccolo}>{useOrologio(o => manca(o, SPARISCE), server)}</time>;
}

/** Lo stesso conto, dipinto e grande quanto lo schermo. Chi ascolta lo sente al minuto, non a ogni secondo. */
export function ContoDipinto({ server }: { server: number }) {
  return <Numero className={s.contoGrande} n={useOrologio(o => manca(o, SPARISCE), server)} detto={useOrologio(o => mancaDetto(o, SPARISCE), server)} palla="palla-notte-p" />;
}
