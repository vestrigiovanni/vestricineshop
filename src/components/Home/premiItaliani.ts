/**
 * I nomi dei premi in italiano. Il catalogo ne ha alcuni in inglese ("Silver
 * Lion for Directing"): dal 23 dicembre 2026 in "Oggi" il premio si legge
 * grande, e si nota. Qui stanno solo quelli con una traduzione sicura; chi
 * manca resta com'è scritto, e i nomi propri (Queer Palm, Prix de la mise en
 * scène) non si traducono.
 */
const ITALIANO: Record<string, string> = {
  'silver lion for directing': "Leone d'argento per la regia",
  'golden lion': "Leone d'oro",
  'golden bear': "Orso d'oro",
  'best film music (silver berlin bear)': "Orso d'argento per la miglior musica",
  "people's choice award": 'Premio del pubblico',
  'audience award for best film': 'Premio del pubblico, miglior film',
  'audience award for best european film': 'Premio del pubblico, miglior film europeo',
  'best picture': 'Miglior film',
  'best film': 'Miglior film',
  'best canadian film': 'Miglior film canadese',
  'best documentary feature': 'Miglior documentario',
  'best director': 'Miglior regia',
  'best foreign director': 'Miglior regista straniero',
  'best actor': 'Miglior attore',
  'best actress': 'Miglior attrice',
  'best foreign actress': 'Miglior attrice straniera',
  'best leading actor': 'Miglior attore protagonista',
  'best makeup and hair': 'Miglior trucco e acconciatura',
  'best original song': 'Miglior canzone originale',
  'best original story': 'Miglior soggetto originale',
  'best producer': 'Miglior produttore',
  'best sound editing': 'Miglior montaggio sonoro',
  'best sound mixing': 'Miglior sonoro',
  'best special visual effects': 'Migliori effetti visivi',
  'best achievement in special visual effects': 'Migliori effetti visivi',
  'best music': 'Miglior musica',
  'best score': 'Miglior colonna sonora',
};

export function premioItaliano(nome: string): string {
  const pulito = nome.trim().replace(/\s+/g, ' ');
  const chiave = pulito.toLowerCase().replace(/’/g, "'");
  // "Best Director (Migliore Regia)": la parte inglese basta a tradurlo.
  return ITALIANO[chiave] ?? ITALIANO[chiave.replace(/\s*\([^)]*\)$/, '')] ?? pulito;
}
