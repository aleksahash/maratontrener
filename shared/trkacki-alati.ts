import type { Okrepa } from './contracts.js';

export type Strategija = 'ravnomeran' | 'brza-druga' | 'kontrolisan';

export function sekundeIzVremena(unos: string) {
  if (!/^(?:\d{1,2}:)?\d{1,3}:[0-5]\d$/.test(unos.trim())) return null;
  const delovi = unos.trim().split(':').map(Number);
  if (delovi.length === 3 && delovi[1] > 59) return null;
  return delovi.reduce((zbir, deo) => zbir * 60 + deo, 0) || null;
}

export function vremeIzSekundi(ukupno: number) {
  const zaokruzeno = Math.round(ukupno);
  const sati = Math.floor(zaokruzeno / 3600);
  const minuti = Math.floor(zaokruzeno / 60) % 60;
  const sekunde = String(zaokruzeno % 60).padStart(2, '0');
  if (!sati) return `${minuti}:${sekunde}`;
  return `${sati}:${String(minuti).padStart(2, '0')}:${sekunde}`;
}

export function napraviProlaze(
  distanca: number,
  vreme: number,
  strategija: Strategija,
) {
  if (
    !Number.isFinite(distanca) ||
    distanca <= 0 ||
    distanca > 500 ||
    !Number.isFinite(vreme) ||
    vreme <= 0
  )
    return [];
  const tackaPromene = strategija === 'kontrolisan' ? 0.1 : 0.5;
  const usporenje = { ravnomeran: 0, 'brza-druga': 0.02, kontrolisan: 0.04 }[
    strategija
  ];
  const prednost = 1 + usporenje;
  const prviDeo = tackaPromene * prednost;
  let prethodniProlaz = 0;
  const tacke = Array.from({ length: Math.ceil(distanca) }, (_, indeks) =>
    Math.min(indeks + 1, distanca),
  );
  return tacke.map((kilometar) => {
    const udeo = kilometar / distanca;
    const napredak =
      udeo <= tackaPromene
        ? udeo * prednost
        : prviDeo +
          ((udeo - tackaPromene) / (1 - tackaPromene)) * (1 - prviDeo);
    const prolaz = Math.round(napredak * vreme);
    const deonica = prolaz - prethodniProlaz;
    prethodniProlaz = prolaz;
    return { kilometar, prolaz, deonica };
  });
}

export function rasporedOkrepe({ trajanje, tecnost, energija }: Okrepa) {
  if (!Number.isInteger(trajanje) || trajanje < 1 || trajanje > 1440) return [];
  const raspored = [];
  for (let minut = 1; minut < trajanje; minut++) {
    const vremeZaTecnost =
      Number.isInteger(tecnost) && tecnost > 0 && minut % tecnost === 0;
    const vremeZaEnergiju =
      Number.isInteger(energija) && energija > 0 && minut % energija === 0;
    if (vremeZaTecnost || vremeZaEnergiju) {
      raspored.push({
        minut,
        tecnost: vremeZaTecnost,
        energija: vremeZaEnergiju,
      });
    }
  }
  return raspored;
}
