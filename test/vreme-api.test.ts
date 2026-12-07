import { afterEach, describe, expect, it, vi } from 'vitest';
import { pretraziMesta, ucitajVreme } from '../src/produkt/vreme-api.js';

afterEach(() => vi.unstubAllGlobals());

describe('Open-Meteo podaci', () => {
  it('traži mesta i odbacuje neispravne rezultate', async () => {
    const zahtev = vi.fn(
      async (_url: string) =>
        new Response(
          JSON.stringify({
            results: [
              {
                name: 'Niš',
                latitude: 43.3,
                longitude: 21.9,
                timezone: 'Europe/Belgrade',
                country: 'Serbia',
              },
              {
                name: 'Loš',
                latitude: '43',
                longitude: null,
                timezone: 'Europe/Belgrade',
              },
            ],
          }),
          { status: 200 },
        ),
    );
    vi.stubGlobal('fetch', zahtev);
    const mesta = await pretraziMesta('  Niš  ', new AbortController().signal);
    expect(mesta).toEqual([
      {
        ime: 'Niš',
        sirina: 43.3,
        duzina: 21.9,
        zona: 'Europe/Belgrade',
        drzava: 'Serbia',
      },
    ]);
    const url = new URL(zahtev.mock.calls[0][0] as string);
    expect(url.host).toBe('geocoding-api.open-meteo.com');
    expect(url.searchParams.get('name')).toBe('Niš');
  });

  it('čita satne, dnevne i trenutne vrednosti, a nedostajuće ostavlja praznim', async () => {
    const zahtev = vi.fn(
      async (_url: string) =>
        new Response(
          JSON.stringify({
            timezone: 'Europe/Belgrade',
            current: {
              time: '2026-12-07T09:00',
              temperature_2m: 8,
              apparent_temperature: 6,
              relative_humidity_2m: 72,
              precipitation: 0,
              weather_code: 3,
              wind_speed_10m: 12,
              wind_direction_10m: 90,
              wind_gusts_10m: 18,
            },
            hourly: {
              time: ['2026-12-07T10:00'],
              temperature_2m: [9],
              apparent_temperature: [7],
              relative_humidity_2m: [70],
              precipitation_probability: [20],
              precipitation: [0],
              wind_speed_10m: [13],
              wind_direction_10m: [95],
              wind_gusts_10m: [null],
              uv_index: [1],
              weather_code: [3],
            },
            daily: {
              time: ['2026-12-07'],
              weather_code: [3],
              temperature_2m_min: [2],
              temperature_2m_max: [10],
              precipitation_probability_max: [30],
              precipitation_sum: [0.2],
              sunrise: ['2026-12-07T07:00'],
              sunset: ['2026-12-07T16:00'],
              uv_index_max: [2],
            },
          }),
          { status: 200 },
        ),
    );
    vi.stubGlobal('fetch', zahtev);
    const prognoza = await ucitajVreme(
      { ime: 'Beograd', sirina: 44.8, duzina: 20.4, zona: 'Europe/Belgrade' },
      new AbortController().signal,
    );
    expect(prognoza.trenutno.temperatura).toBe(8);
    expect(prognoza.trenutno.verovatnoca).toBeNull();
    expect(prognoza.sati[0].udari).toBeNull();
    expect(prognoza.dani[0].izlazak).toBe('2026-12-07T07:00');
    const url = new URL(zahtev.mock.calls[0][0] as string);
    expect(url.searchParams.get('timezone')).toBe('auto');
    expect(url.searchParams.get('forecast_days')).toBe('16');
    expect(url.searchParams.get('hourly')).toContain('uv_index');
  });

  it('prijavljuje grešku kada prognoza nema upotrebljive podatke', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ current: {}, hourly: {}, daily: {} }), {
            status: 200,
          }),
      ),
    );
    await expect(
      ucitajVreme(
        { ime: 'Niš', sirina: 43.3, duzina: 21.9, zona: 'Europe/Belgrade' },
        new AbortController().signal,
      ),
    ).rejects.toThrow('Prognoza trenutno nije dostupna.');
  });
});
