import { describe, expect, it } from 'vitest';
import { najboljiTermin, oceniUslove, opisVremena } from '../shared/vreme.js';
import type { SatnaPrognoza } from '../shared/vreme.js';

const sat: SatnaPrognoza = {
  vreme: '2026-12-07T09:00',
  temperatura: 15,
  osecaj: 15,
  padavine: 0,
  verovatnoca: 5,
  vetar: 8,
  smerVetra: 180,
  udari: 14,
  vlaznost: 60,
  uv: 2,
  kod: 1,
};

describe('preporuka za trčanje', () => {
  it('opisuje povoljne uslove i ne predstavlja ih kao garanciju', () => {
    expect(oceniUslove(sat)).toEqual({
      nivo: 'dobro',
      razlog: 'Uslovi pogoduju trčanju napolju.',
    });
  });

  it('prepoznaje grmljavinu i jaku kišu', () => {
    expect(oceniUslove({ ...sat, kod: 95 }).nivo).toBe('unutra');
    expect(oceniUslove({ ...sat, padavine: 5 }).razlog).toContain('kiša');
  });

  it('pooštrava procenu za duge treninge i intervale', () => {
    expect(oceniUslove({ ...sat, osecaj: 25 }, 'Lagano trčanje').nivo).toBe(
      'dobro',
    );
    expect(oceniUslove({ ...sat, osecaj: 25 }, 'Dugo trčanje').nivo).toBe(
      'oprez',
    );
    expect(oceniUslove({ ...sat, osecaj: 25 }, 'Intervali').nivo).toBe('oprez');
  });

  it('ne tvrdi da su uslovi povoljni ako nedostaje ključni podatak', () => {
    expect(oceniUslove({ ...sat, temperatura: null, osecaj: null }).nivo).toBe(
      'oprez',
    );
  });

  it('bira bolji dnevni termin, a ne noć ili opasne uslove', () => {
    expect(
      najboljiTermin([
        { ...sat, vreme: '2026-12-07T03:00' },
        { ...sat, vreme: '2026-12-07T09:00', osecaj: 28 },
        { ...sat, vreme: '2026-12-07T17:00' },
      ])?.vreme,
    ).toBe('2026-12-07T17:00');
    expect(najboljiTermin([{ ...sat, kod: 95 }])).toBeUndefined();
  });

  it('prevodi vremenske kodove na srpski', () => {
    expect(opisVremena(0)).toBe('Vedro');
    expect(opisVremena(95)).toBe('Grmljavina');
  });
});
