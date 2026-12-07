export type PlanSummary = {
  id: number;
  ime: string;
  datum_trke: string;
  distanca: number;
};

export type Training = {
  id: number;
  plan_id: number;
  datum: string;
  nedelja: number;
  tip: string;
  trajanje: number;
  plan_km: number;
  ciljni_tempo: number | null;
  zavrsen: number;
  stvarno_km: number | null;
  stvarno_min: number | null;
  napor?: number | null;
  opcija: 'trcanje' | 'cucnjevi';
};

export type Oporavak = {
  datum: string;
  san: number;
  zamor: number;
  osecaj: number;
};
export type Okrepa = { trajanje: number; tecnost: number; energija: number };
export type Dnevnik = {
  oporavak: Oporavak[];
  okrepa: Okrepa;
  listaTrke: string[];
};

export type Plan = PlanSummary & {
  nivo: string;
  dana_nedeljno: number;
  dani: string;
  dugi_dan: number;
  tempo: number;
  baza_km: number;
  pocetak: string;
  grad: string;
  km_odjednom: number | null;
  treninzi: Training[];
};
