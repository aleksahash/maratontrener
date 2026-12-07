export const DAYS = [
  'Nedelja',
  'Ponedeljak',
  'Utorak',
  'Sreda',
  'Četvrtak',
  'Petak',
  'Subota',
];
export const LEVELS = {
  pocetni: 'Početni',
  srednji: 'Srednji',
  napredni: 'Napredni',
};
export const CITIES = {
  nis: ['Niš', 43.32, 21.9],
  beograd: ['Beograd', 44.82, 20.46],
  novisad: ['Novi Sad', 45.27, 19.83],
  kragujevac: ['Kragujevac', 44.01, 20.92],
} as const;
export type City = keyof typeof CITIES;
export const RACES: Record<
  number,
  { label: string; weeks: number[]; days: number; base: number; peak: number }
> = {
  5: { label: '5 km', weeks: [9, 7, 6], days: 3, base: 0, peak: 5 },
  10: { label: '10 km', weeks: [12, 10, 8], days: 3, base: 3, peak: 9 },
  21.0975: {
    label: 'Polumaraton',
    weeks: [16, 14, 12],
    days: 3,
    base: 7,
    peak: 17,
  },
  42.195: {
    label: 'Maraton',
    weeks: [24, 22, 18],
    days: 4,
    base: 14,
    peak: 30,
  },
};
const DAY = 86400000;
export const today = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Belgrade' }).format();
export const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(b) - Date.parse(a)) / DAY);
export const addDays = (date: string, count: number) =>
  new Date(Date.parse(date) + count * DAY).toISOString().slice(0, 10);
export const weekday = (date: string) => new Date(date).getUTCDay();
export const formatDate = (date: string) =>
  new Intl.DateTimeFormat('sr-Latn-RS', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(date));
export const validDate = (date: unknown): date is string =>
  typeof date === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(date) &&
  Number.isFinite(Date.parse(date)) &&
  addDays(date, 0) === date;

export type PlanInput = {
  ime: string;
  datum_trke: string;
  distanca: number;
  nivo: string;
  tempo: number;
  km_odjednom: number;
  dani: number[];
  dugi_dan: number;
  pocetak: string;
};

export function validatePlan(raw: unknown, start = today()) {
  const data =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const ime = typeof data.ime === 'string' ? data.ime.trim() : '';
  const { datum_trke, nivo } = data;
  const distanca = Number(data.distanca);
  const tempo = Number(data.tempo);
  const km_odjednom = Number(data.km_odjednom);
  const rawDays: unknown[] = Array.isArray(data.dani)
    ? [...new Set<unknown>(data.dani)]
    : [];
  const dani = rawDays.filter(
    (day): day is number =>
      typeof day === 'number' && Number.isInteger(day) && day >= 0 && day <= 6,
  );
  const dugi_dan =
    data.dugi_dan === '' || data.dugi_dan == null
      ? [6, 0, ...dani].find((day) => dani.includes(day))
      : Number(data.dugi_dan);
  const race = RACES[distanca];
  const level =
    typeof nivo === 'string' ? Object.keys(LEVELS).indexOf(nivo) : -1;
  const days = validDate(datum_trke) ? daysBetween(start, datum_trke) : NaN;
  const errors: Record<string, string> = {};
  if (!ime || ime.length > 60) errors.ime = 'Unesi ime od 1 do 60 znakova.';
  if (!Number.isFinite(days) || days <= 0)
    errors.datum_trke = 'Unesi datum trke u budućnosti.';
  else if (days > 365) errors.datum_trke = 'Izaberi datum u narednih 365 dana.';
  else if (race && level >= 0 && days < race.weeks[level] * 7)
    errors.datum_trke = `Cilj je preblizu za izabrani nivo. Imaš ${(days / 7).toFixed(1)} nedelja, a planer traži najmanje ${race.weeks[level]}. Izaberi kasniji datum ili kraću distancu.`;
  if (!race) errors.distanca = 'Izaberi distancu.';
  if (level < 0) errors.nivo = 'Izaberi trenutni nivo.';
  if (!Number.isFinite(tempo) || tempo < 2 || tempo > 30)
    errors.tempo = 'Unesi procenu od 2 do 30 min/km.';
  if (
    data.km_odjednom === '' ||
    data.km_odjednom == null ||
    !Number.isFinite(km_odjednom) ||
    km_odjednom < 0 ||
    km_odjednom > 100
  )
    errors.km_odjednom =
      'Unesi od 0 do 100 km koje možeš da pretrčiš odjednom.';
  else if (race && km_odjednom < race.base)
    errors.km_odjednom = `Cilj je zahtevan za tvoj trenutni nivo. Za ovu distancu planer traži da već možeš da pretrčiš ${race.base} km u jednom treningu.`;
  const minimum = race?.days ?? 3;
  if (
    dani.length !== rawDays.length ||
    dani.length < minimum ||
    dani.length > 5
  )
    errors.dani = `Za ovu distancu izaberi ${minimum}–5 dana. Planer ostavlja najmanje dva dana za odmor.`;
  if (dugi_dan === undefined || !dani.includes(dugi_dan))
    errors.dugi_dan = 'Dan dužeg trčanja mora biti među izabranim danima.';
  const value: PlanInput | null =
    Object.keys(errors).length ||
    typeof datum_trke !== 'string' ||
    typeof nivo !== 'string' ||
    dugi_dan === undefined
      ? null
      : {
          ime,
          datum_trke,
          distanca,
          nivo,
          tempo,
          km_odjednom,
          dani,
          dugi_dan,
          pocetak: start,
        };
  return { errors, value };
}

export function generatePlan(plan: PlanInput) {
  const days = daysBetween(plan.pocetak, plan.datum_trke);
  const weeks = Math.ceil(days / 7);
  const race = RACES[plan.distanca];
  const taper = plan.distanca >= 42 ? [0.8, 0.65, 0.45] : [0.8, 0.55];
  const buildWeeks = weeks - taper.length;
  const base = Math.min(race.peak, Math.max(1, plan.km_odjednom * 0.8));
  const peak = Math.min(race.peak, base * 1.1 ** (buildWeeks - 1));
  const sessions = [];
  for (let week = 0; week < weeks; week += 1) {
    const dates = Array.from(
      { length: Math.min(7, days - week * 7) },
      (_, offset) => addDays(plan.pocetak, week * 7 + offset),
    ).filter((date) => plan.dani.includes(weekday(date)));
    const long =
      dates.find((date) => weekday(date) === plan.dugi_dan) ?? dates.at(-1);
    const target =
      week < buildWeeks
        ? Math.min(peak, base * 1.1 ** week)
        : peak * taper[week - buildWeeks];
    for (const date of dates) {
      const isLong = date === long;
      const beginner = plan.km_odjednom < 3;
      const easyPace = plan.tempo + 1;
      // Ne traži ubrzavanje u nedeljama odmora ili dok trkač kombinuje hodanje i trčanje.
      const improvement =
        isLong && !beginner && week < buildWeeks
          ? Math.min(week * 3, 15, Math.floor(easyPace * 60 * 0.04))
          : 0;
      const paceSeconds = Math.round(easyPace * 60) - improvement;
      const km = Math.round((isLong ? target : target * 0.55) * 10) / 10;
      sessions.push({
        datum: date,
        nedelja: week + 1,
        tip: isLong
          ? beginner
            ? 'Dugo hodanje i lagano trčanje'
            : 'Dugo trčanje'
          : beginner
            ? 'Hodanje i lagano trčanje'
            : 'Lagano trčanje',
        plan_km: km,
        trajanje: Math.round((km * paceSeconds) / 60),
        ciljni_tempo: paceSeconds,
      });
    }
  }
  return sessions;
}
