export const PUTANJE = {
  pocetna: '/',
  pregled: '/dashboard',
  stariPregled: '/pregled',
  alati: '/tempo',
  noviPlan: '/novi-plan',
  plan: '/moj-plan',
  dnevnik: '/dnevnik',
  danTrke: '/dan-trke',
  vreme: '/vreme',
  prijava: '/prijava',
} as const;

export const SVE_PUTANJE = Object.values(PUTANJE);
