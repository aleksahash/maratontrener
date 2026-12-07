import { useEffect, useState } from 'react';
import { getPlan, listPlans, message } from '../api.js';
import type { Plan, PlanSummary } from '../../shared/contracts.js';

export const datum = (dan: string, opcije: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }) =>
  new Intl.DateTimeFormat('sr-Latn-RS', { timeZone: 'UTC', ...opcije }).format(new Date(dan));

export const tempo = (minuti: number) => {
  const sekunde = Math.round(minuti * 60);
  return Math.floor(sekunde / 60) + ':' + String(sekunde % 60).padStart(2, '0');
};

export const vreme = (minuti: number) => {
  const sekunde = Math.round(minuti * 60);
  return Math.floor(sekunde / 3600) + ':' + String(Math.floor(sekunde / 60) % 60).padStart(2, '0') + ':' + String(sekunde % 60).padStart(2, '0');
};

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
        const svi = await listPlans();
        const korisnikov = svi.find(p => p.id === odabran) ?? svi[0];
        const detalji = korisnikov && await getPlan(korisnikov.id);
        if (aktivan) { setPlanovi(svi); setPlan(detalji); }
      } catch (error) {
        if (aktivan) setGreska(message(error));
      } finally {
        if (aktivan) setUcitavanje(false);
      }
    }
    void ucitaj();
    return () => { aktivan = false; };
  }, [odabran, pokusaj]);
  return { plan, planovi, setOdabran, ucitavanje, greska, ponovi: () => setPokusaj(pokusaj + 1) };
}
