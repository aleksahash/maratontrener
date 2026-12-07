import { expect, it } from 'vitest';
import type { Training } from '../shared/contracts.js';
import { opterecenje, zbirKilometara } from '../shared/napredak.js';

const unos = (datum: string, napor: number | null, zavrsen = 1): Training => ({
  datum,
  napor,
  zavrsen,
  stvarno_km: 10,
  stvarno_min: 60,
  plan_km: 12,
  trajanje: 70,
  id: 1,
  plan_id: 1,
  nedelja: 1,
  tip: 'Lagano trčanje',
  ciljni_tempo: 6,
  opcija: 'trcanje',
});

it('razlikuje plan, ostvarenje i propuštene treninge', () => {
  expect(
    zbirKilometara(
      [unos('2026-12-05', 5), unos('2026-12-06', null, 2)],
      '2026-12-01',
      '2026-12-07',
    ),
  ).toEqual({ planirano: 24, ostvareno: 10, zavrseno: 1 });
});

it('sabira samo zabeleženi napor i broji nepotpune unose', () => {
  const treninzi = [
    unos('2026-11-30', 4),
    unos('2026-12-01', 5),
    unos('2026-12-04', null),
    unos('2026-12-06', 8, 2),
  ];
  expect(opterecenje(treninzi, '2026-12-07')).toEqual({
    zbir: 300,
    nedostaje: 1,
    unosa: 1,
  });
});
