import Link from 'next/link';
import s from './Capodanno.module.css';

/** Dall'una di notte del 1° gennaio 2027 a questo indirizzo resta solo questo. */
export default function Scomparsa({ link, altre }: { link: string; /** Il film ha ancora spettacoli. */ altre: boolean }) {
  return (
    <div className={s.scomparsa}>
      {/* eslint-disable-next-line @next/next/no-img-element -- già della misura giusta */}
      <img src="/capodanno/palla-notte-p.webp" width={260} height={260} alt="" />
      <h1>Questa pagina è scomparsa all’una di notte del 1° gennaio 2027.</h1>
      <p>Era quella di «La bola negra», la proiezione cominciata nel 2026 e finita nel 2027.</p>
      <nav><Link href={link} prefetch={false}>{altre ? 'Le altre date del film' : 'La pagina del film'}</Link><Link href="/" prefetch={false}>Vestri Cinema</Link></nav>
    </div>
  );
}
