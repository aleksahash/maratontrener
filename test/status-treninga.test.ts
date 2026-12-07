import { expect, test } from 'vitest';
import type { Training } from '../shared/contracts.js';
import { statusTreninga } from '../src/produkt/podaci.js';

test('pregled i raspored koriste isti status uz tekst prilagođen ekranu', () => {
  const trening = { datum: '2026-12-06', zavrsen: 0 } as Training;
  expect(statusTreninga(trening, '2026-12-07', 'pregled')).toBe('Bez zapisa');
  expect(statusTreninga(trening, '2026-12-06', 'raspored')).toBe('Planirano');
  trening.zavrsen = 1;
  expect(statusTreninga(trening, '2026-12-07', 'pregled')).toBe('Završen');
  expect(statusTreninga(trening, '2026-12-07', 'raspored')).toBe(
    'Evidentirano',
  );
  trening.zavrsen = 2;
  expect(statusTreninga(trening, '2026-12-07', 'pregled')).toBe('Propušten');
  expect(statusTreninga(trening, '2026-12-07', 'raspored')).toBe('Propušteno');
});
