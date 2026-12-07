import type {
  DnevnaPrognoza,
  PrognozaPodaci,
  SatnaPrognoza,
} from '../../shared/vreme.js';
import { CITIES } from '../../shared/logic.js';

export type Mesto = {
  ime: string;
  oblast?: string;
  drzava?: string;
  sirina: number;
  duzina: number;
  zona: string;
};

const kljucMesta = 'maraton-mesto-treninga';
export const pocetnoMesto: Mesto = {
  ime: 'Beograd',
  drzava: 'Srbija',
  sirina: 44.82,
  duzina: 20.46,
  zona: 'Europe/Belgrade',
};

export function sacuvanoMesto(): Mesto {
  try {
    const vrednost: unknown = JSON.parse(
      localStorage.getItem(kljucMesta) ?? 'null',
    );
    if (vrednost && typeof vrednost === 'object') {
      const mesto = vrednost as Partial<Mesto>;
      if (
        typeof mesto.ime === 'string' &&
        typeof mesto.sirina === 'number' &&
        Math.abs(mesto.sirina) <= 90 &&
        typeof mesto.duzina === 'number' &&
        Math.abs(mesto.duzina) <= 180 &&
        typeof mesto.zona === 'string'
      )
        return mesto as Mesto;
    }
    const stariGrad = localStorage.getItem('maraton-grad');
    if (stariGrad && Object.hasOwn(CITIES, stariGrad)) {
      const [ime, sirina, duzina] = CITIES[stariGrad as keyof typeof CITIES];
      return { ime, sirina, duzina, zona: 'Europe/Belgrade', drzava: 'Srbija' };
    }
  } catch {
    /* Lokalno čuvanje može biti isključeno. */
  }
  return pocetnoMesto;
}

export function sacuvajMesto(mesto: Mesto) {
  try {
    localStorage.setItem(kljucMesta, JSON.stringify(mesto));
  } catch {
    /* Izbor ostaje aktivan do zatvaranja stranice. */
  }
}

const nedostupno = 'Prognoza trenutno nije dostupna.';
const zapis = (vrednost: unknown): Record<string, unknown> =>
  vrednost !== null && typeof vrednost === 'object' && !Array.isArray(vrednost)
    ? (vrednost as Record<string, unknown>)
    : {};
const tekst = (vrednost: unknown): string | null =>
  typeof vrednost === 'string' && vrednost.length > 0 ? vrednost : null;
const broj = (vrednost: unknown): number | null =>
  typeof vrednost === 'number' && Number.isFinite(vrednost) ? vrednost : null;
const izNiza = (
  podaci: Record<string, unknown>,
  polje: string,
  red: number,
): unknown => (Array.isArray(podaci[polje]) ? podaci[polje][red] : undefined);

async function preuzmi(
  url: URL,
  signal: AbortSignal,
): Promise<Record<string, unknown>> {
  let odgovor: Response;
  try {
    odgovor = await fetch(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
    });
  } catch (greska) {
    if (signal.aborted) throw greska;
    throw new Error(
      'Veza sa servisom za prognozu nije uspela. Pokušaj ponovo.',
    );
  }
  if (!odgovor.ok)
    throw new Error(
      odgovor.status === 429
        ? 'Servis za prognozu trenutno prima previše zahteva. Pokušaj malo kasnije.'
        : nedostupno,
    );
  try {
    return zapis(await odgovor.json());
  } catch {
    throw new Error(nedostupno);
  }
}

export async function pretraziMesta(
  upit: string,
  signal: AbortSignal,
): Promise<Mesto[]> {
  const ime = upit.trim();
  if (ime.length < 2) return [];
  const url = new URL('https://geocoding-api.open-meteo.com/v1/search');
  url.search = new URLSearchParams({
    name: ime,
    count: '6',
    language: 'sr',
    format: 'json',
  }).toString();
  const rezultat = await preuzmi(url, signal);
  if (!Array.isArray(rezultat.results)) return [];
  return rezultat.results.flatMap((vrednost): Mesto[] => {
    const red = zapis(vrednost);
    const naziv = tekst(red.name);
    const sirina = broj(red.latitude);
    const duzina = broj(red.longitude);
    const zona = tekst(red.timezone);
    if (
      !naziv ||
      sirina === null ||
      duzina === null ||
      !zona ||
      Math.abs(sirina) > 90 ||
      Math.abs(duzina) > 180
    )
      return [];
    const drzava =
      typeof red.country_code === 'string' &&
      /^[A-Z]{2}$/u.test(red.country_code)
        ? new Intl.DisplayNames(['sr-Latn-RS'], { type: 'region' }).of(
            red.country_code,
          )
        : tekst(red.country);
    return [
      {
        ime: naziv,
        sirina,
        duzina,
        zona,
        ...(tekst(red.admin1) ? { oblast: tekst(red.admin1)! } : {}),
        ...(drzava ? { drzava } : {}),
      },
    ];
  });
}

function sat(
  red: Record<string, unknown>,
  indeks: number,
): SatnaPrognoza | null {
  const vreme = tekst(izNiza(red, 'time', indeks));
  if (!vreme) return null;
  return {
    vreme,
    temperatura: broj(izNiza(red, 'temperature_2m', indeks)),
    osecaj: broj(izNiza(red, 'apparent_temperature', indeks)),
    padavine: broj(izNiza(red, 'precipitation', indeks)),
    verovatnoca: broj(izNiza(red, 'precipitation_probability', indeks)),
    vetar: broj(izNiza(red, 'wind_speed_10m', indeks)),
    smerVetra: broj(izNiza(red, 'wind_direction_10m', indeks)),
    udari: broj(izNiza(red, 'wind_gusts_10m', indeks)),
    vlaznost: broj(izNiza(red, 'relative_humidity_2m', indeks)),
    uv: broj(izNiza(red, 'uv_index', indeks)),
    kod: broj(izNiza(red, 'weather_code', indeks)),
  };
}

function dan(
  red: Record<string, unknown>,
  indeks: number,
): DnevnaPrognoza | null {
  const datum = tekst(izNiza(red, 'time', indeks));
  if (!datum) return null;
  return {
    datum,
    minimum: broj(izNiza(red, 'temperature_2m_min', indeks)),
    maksimum: broj(izNiza(red, 'temperature_2m_max', indeks)),
    padavine: broj(izNiza(red, 'precipitation_sum', indeks)),
    verovatnoca: broj(izNiza(red, 'precipitation_probability_max', indeks)),
    izlazak: tekst(izNiza(red, 'sunrise', indeks)),
    zalazak: tekst(izNiza(red, 'sunset', indeks)),
    uv: broj(izNiza(red, 'uv_index_max', indeks)),
    kod: broj(izNiza(red, 'weather_code', indeks)),
  };
}

export async function ucitajVreme(
  mesto: Mesto,
  signal: AbortSignal,
): Promise<PrognozaPodaci> {
  if (
    !Number.isFinite(mesto.sirina) ||
    Math.abs(mesto.sirina) > 90 ||
    !Number.isFinite(mesto.duzina) ||
    Math.abs(mesto.duzina) > 180
  )
    throw new Error('Lokacija nije ispravna.');
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: String(mesto.sirina),
    longitude: String(mesto.duzina),
    timezone: 'auto',
    forecast_days: '16',
    current:
      'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
    hourly:
      'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,weather_code',
    daily:
      'weather_code,temperature_2m_min,temperature_2m_max,precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max',
  }).toString();
  const odgovor = await preuzmi(url, signal);
  const sadasnji = zapis(odgovor.current);
  const satni = zapis(odgovor.hourly);
  const dnevni = zapis(odgovor.daily);
  const trenutnoVreme = tekst(sadasnji.time);
  if (
    !trenutnoVreme ||
    !Array.isArray(satni.time) ||
    !Array.isArray(dnevni.time)
  )
    throw new Error(nedostupno);
  const sati = satni.time.flatMap((_: unknown, indeks: number) => {
    const podatak = sat(satni, indeks);
    return podatak ? [podatak] : [];
  });
  const dani = dnevni.time.flatMap((_: unknown, indeks: number) => {
    const podatak = dan(dnevni, indeks);
    return podatak ? [podatak] : [];
  });
  if (!sati.length || !dani.length) throw new Error(nedostupno);
  const istiSat = sati.find(
    (podatak) => podatak.vreme.slice(0, 13) === trenutnoVreme.slice(0, 13),
  );
  return {
    trenutno: {
      vreme: trenutnoVreme,
      temperatura: broj(sadasnji.temperature_2m),
      osecaj: broj(sadasnji.apparent_temperature),
      padavine: broj(sadasnji.precipitation),
      verovatnoca: istiSat?.verovatnoca ?? null,
      vetar: broj(sadasnji.wind_speed_10m),
      smerVetra: broj(sadasnji.wind_direction_10m),
      udari: broj(sadasnji.wind_gusts_10m),
      vlaznost: broj(sadasnji.relative_humidity_2m),
      uv: istiSat?.uv ?? null,
      kod: broj(sadasnji.weather_code),
    },
    sati,
    dani,
    vremenskaZona: tekst(odgovor.timezone) ?? mesto.zona,
  };
}
