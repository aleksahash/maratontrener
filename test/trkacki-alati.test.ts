import { describe, expect, it } from 'vitest';
import {
  napraviProlaze,
  rasporedOkrepe,
  sekundeIzVremena,
} from '../shared/trkacki-alati.js';

describe('Trkački alati', () => {
  it('pretvara vreme i odbacuje nepotpune ili neispravne unose', () => {
    expect(sekundeIzVremena('3:45:00')).toBe(13500);
    expect(sekundeIzVremena('45:00')).toBe(2700);
    expect(sekundeIzVremena('1:75:00')).toBeNull();
    expect(sekundeIzVremena('0:00')).toBeNull();
  });

  it('dodaje cilj maratona i ne duplira cilj na celom kilometru', () => {
    expect(napraviProlaze(42.195, 14400, 'ravnomeran')).toHaveLength(43);
    expect(napraviProlaze(5, 1500, 'ravnomeran').at(-1)).toEqual({
      kilometar: 5,
      prolaz: 1500,
      deonica: 300,
    });
  });

  it('usporava početak uz isto vreme cilja', () => {
    for (const strategija of ['brza-druga', 'kontrolisan'] as const) {
      const prolazi = napraviProlaze(10, 3000, strategija);
      expect(prolazi[0].deonica).toBeGreaterThan(300);
      expect(prolazi.at(-1)?.prolaz).toBe(3000);
      expect(prolazi.reduce((zbir, red) => zbir + red.deonica, 0)).toBe(3000);
    }
  });

  it('spaja istovremene podsetnike i završava raspored pre cilja', () => {
    expect(rasporedOkrepe({ trajanje: 60, tecnost: 15, energija: 30 })).toEqual(
      [
        { minut: 15, tecnost: true, energija: false },
        { minut: 30, tecnost: true, energija: true },
        { minut: 45, tecnost: true, energija: false },
      ],
    );
    expect(rasporedOkrepe({ trajanje: 10, tecnost: 0, energija: 5 })).toEqual([
      { minut: 5, tecnost: false, energija: true },
    ]);
  });
});
