'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';

/** Un trailer da vedere con l'audio, a sala buia. */
export interface Spettacolo {
  /** I trailer del film, in ordine: se il primo non si vede si passa al prossimo. */
  chiavi: string[];
  titolo: string;
  /** L'indirizzo della foto che sta sullo schermo finché il video non si accende. */
  foto: string;
}

interface TrailerContextType {
  aperto: Spettacolo | null;
  openTrailer: (spettacolo: Spettacolo) => void;
  closeTrailer: () => void;
}

const TrailerContext = createContext<TrailerContextType | undefined>(undefined);

export function TrailerProvider({ children }: { children: React.ReactNode }) {
  const [aperto, setAperto] = useState<Spettacolo | null>(null);
  const closeTrailer = useCallback(() => setAperto(null), []);
  return (
    <TrailerContext.Provider value={{ aperto, openTrailer: setAperto, closeTrailer }}>
      {children}
    </TrailerContext.Provider>
  );
}

export function useTrailer() {
  const context = useContext(TrailerContext);
  if (context === undefined) {
    throw new Error('useTrailer must be used within a TrailerProvider');
  }
  return context;
}
