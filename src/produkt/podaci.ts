import { useEffect, useState } from 'react';
import { getPlan, listPlans, message } from '../api.js';
import type { Plan, PlanSummary, Training } from '../../shared/contracts.js';

export const datum = (
  dan: string,
  opcije: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' },
) =>
  new Intl.DateTimeFormat('sr-Latn-RS', { timeZone: 'UTC', ...opcije }).format(
    new Date(dan),
  );

export const tempo = (minuti: number) => {
  const sekunde = Math.round(minuti * 60);
  return Math.floor(sekunde / 60) + ':' + String(sekunde % 60).padStart(2, '0');
};

export const vreme = (minuti: number) => {
  const sekunde = Math.round(minuti * 60);
  return (
    Math.floor(sekunde / 3600) +
    ':' +
    String(Math.floor(sekunde / 60) % 60).padStart(2, '0') +
    ':' +
    String(sekunde % 60).padStart(2, '0')
  );
};

export function statusTreninga(
  trening: Training,
  danas: string,
  prikaz: 'pregled' | 'raspored' = 'raspored',
) {
  if (trening.zavrsen === 1)
    return prikaz === 'pregled' ? 'Završen' : 'Evidentirano';
  if (trening.zavrsen === 2)
    return prikaz === 'pregled' ? 'Propušten' : 'Propušteno';
  if (trening.datum < danas) return 'Bez zapisa';
  return prikaz === 'pregled' ? 'Planiran' : 'Planirano';
}

export async function ucitajPlan(odabran?: number) {
  const planovi = await listPlans();
  const izabrani = planovi.find((plan) => plan.id === odabran) ?? planovi[0];
  return { planovi, plan: izabrani ? await getPlan(izabrani.id) : undefined };
}

export function usePlanPodaci() {
  const [plan, setPlan] = useState<Plan>();
  const [planovi, setPlanovi] = useState<PlanSummary[]>([]);
  const [odabran, setOdabran] = useState<number>();
  const [ucitavanje, setUcitavanje] = useState(true);
  const [greska, setGreska] = useState('');
  const [pokusaj, setPokusaj] = useState(0);
  useEffect(() => {
    let aktivan = true;
    async function ucitaj() {
      setUcitavanje(true);
      setGreska('');
      try {
        const podaci = await ucitajPlan(odabran);
        if (aktivan) {
          setPlanovi(podaci.planovi);
          setPlan(podaci.plan);
        }
      } catch (error) {
        if (aktivan) setGreska(message(error));
      } finally {
        if (aktivan) setUcitavanje(false);
      }
    }
    void ucitaj();
    return () => {
      aktivan = false;
    };
  }, [odabran, pokusaj]);
  return {
    plan,
    planovi,
    setOdabran,
    ucitavanje,
    greska,
    ponovi: () => setPokusaj(pokusaj + 1),
  };
}
