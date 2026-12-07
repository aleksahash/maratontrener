export const PUTANJE = {
  pocetna: '/',
  pregled: '/dashboard',
  stariPregled: '/pregled',
  alati: '/tempo',
  noviPlan: '/novi-plan',
  plan: '/moj-plan',
  dnevnik: '/dnevnik',
  vreme: '/vreme',
  dokumenti: '/dokumenti',
  prijava: '/prijava',
} as const;

export const SVE_PUTANJE = Object.values(PUTANJE);
