'use client';
import { usePathname } from 'next/navigation';
import Footer from './Footer';

export default function ClientFooter() {
  const pathname = usePathname();
  // Il footer pubblico non entra in cabina né sullo schermo d'ingresso. Nemmeno
  // nella pagina di un film: lì in fondo c'è il trailer, a tutto schermo.
  const isHidden = pathname === '/display-esterno' || pathname.startsWith('/admin') || pathname.startsWith('/film/') || pathname === '/capodanno';
  
  if (isHidden) return null;
  
  return <Footer />;
}
