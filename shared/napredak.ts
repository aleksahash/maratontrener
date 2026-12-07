import type { Training } from './contracts.js';
import { addDays, weekday } from './logic.js';

export const pocetakNedelje = (datum: string) =>
  addDays(datum, -((weekday(datum) + 6) % 7));
export const uPeriodu = (skup: Training[], od: string, doDatuma: string) =>
  skup.filter((t) => t.datum >= od && t.datum <= doDatuma);

export function zbirKilometara(skup: Training[], od: string, doDatuma: string) {
  const period = uPeriodu(skup, od, doDatuma);
  const zavrseni = period.filter((t) => t.zavrsen === 1);
  return {
    planirano: period.reduce((zbir, t) => zbir + t.plan_km, 0),
    ostvareno: zavrseni.reduce((zbir, t) => zbir + (t.stvarno_km ?? 0), 0),
    zavrseno: zavrseni.length,
  };
}

export function opterecenje(skup: Training[], datum: string) {
  const period = uPeriodu(skup, addDays(datum, -6), datum).filter(
    (t) => t.zavrsen === 1,
  );
  const popunjeni = period.filter(
    (t) => t.napor != null && t.stvarno_min != null,
  );
  return {
    zbir: popunjeni.reduce(
      (zbir, t) => zbir + (t.napor ?? 0) * (t.stvarno_min ?? 0),
      0,
    ),
    nedostaje: period.length - popunjeni.length,
    unosa: popunjeni.length,
  };
}
