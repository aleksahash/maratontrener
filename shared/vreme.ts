export type SatnaPrognoza = {
  vreme: string;
  temperatura: number | null;
  osecaj: number | null;
  padavine: number | null;
  verovatnoca: number | null;
  vetar: number | null;
  smerVetra: number | null;
  udari: number | null;
  vlaznost: number | null;
  uv: number | null;
  kod: number | null;
};

export type DnevnaPrognoza = {
  datum: string;
  minimum: number | null;
  maksimum: number | null;
  padavine: number | null;
  verovatnoca: number | null;
  izlazak: string | null;
  zalazak: string | null;
  uv: number | null;
  kod: number | null;
};

export type TrenutnoVreme = SatnaPrognoza;

export type PrognozaPodaci = {
  trenutno: TrenutnoVreme;
  sati: SatnaPrognoza[];
  dani: DnevnaPrognoza[];
  vremenskaZona: string;
};

export function opisVremena(kod: number): string {
  if (!Number.isFinite(kod) || kod < 0) return 'Nema podataka';
  if (kod === 0) return 'Vedro';
  if (kod <= 3) return 'Delimično oblačno';
  if (kod <= 48) return 'Magla';
  if (kod <= 57) return 'Rosulja';
  if (kod <= 67) return 'Kiša';
  if (kod <= 77) return 'Sneg';
  if (kod <= 82) return 'Pljuskovi';
  if (kod <= 86) return 'Snežni pljuskovi';
  if (kod >= 95) return 'Grmljavina';
  return 'Promenljivo';
}

export function oceniUslove(
  sat: SatnaPrognoza,
  tipTreninga = '',
): {
  nivo: 'dobro' | 'oprez' | 'unutra';
  razlog: string;
} {
  const zahtevniji = /dugo|interval|tempo|brzo|trka/i.test(tipTreninga);
  const osecaj = sat.osecaj ?? sat.temperatura;

  if (
    sat.kod !== null &&
    (sat.kod >= 95 || [66, 67, 75, 77, 86].includes(sat.kod))
  )
    return {
      nivo: 'unutra',
      razlog:
        sat.kod >= 95
          ? 'Prognozirana je grmljavina; razmotri trening u zatvorenom.'
          : 'Ledene padavine ili jak sneg otežavaju trčanje napolju.',
    };
  if (sat.padavine !== null && sat.padavine >= 4)
    return {
      nivo: 'unutra',
      razlog: 'Prognozirana je jaka kiša; razmotri trening u zatvorenom.',
    };
  if (
    (sat.udari !== null && sat.udari >= 60) ||
    (sat.vetar !== null && sat.vetar >= 45)
  )
    return { nivo: 'unutra', razlog: 'Jak vetar otežava trening napolju.' };
  if (osecaj !== null && (osecaj >= (zahtevniji ? 30 : 32) || osecaj <= -10))
    return {
      nivo: 'unutra',
      razlog: 'Osećaj temperature je nepovoljan za planirani trening napolju.',
    };
  if (sat.uv !== null && sat.uv >= 11)
    return {
      nivo: 'unutra',
      razlog:
        'UV zračenje je veoma jako; izaberi kasniji termin ili trening u zatvorenom.',
    };

  if (osecaj === null || sat.padavine === null || sat.vetar === null)
    return {
      nivo: 'oprez',
      razlog: 'Nedostaju ključni podaci; proveri uslove pre treninga.',
    };
  if (osecaj >= (zahtevniji ? 24 : 27) || osecaj <= 0)
    return {
      nivo: 'oprez',
      razlog:
        'Osećaj temperature traži sporiji tempo, prikladnu opremu ili drugi termin.',
    };
  if (sat.padavine >= 1 || (sat.verovatnoca !== null && sat.verovatnoca >= 60))
    return {
      nivo: 'oprez',
      razlog: 'Moguće su padavine; proveri termin i podlogu pre trčanja.',
    };
  if ((sat.udari !== null && sat.udari >= 40) || sat.vetar >= 30)
    return {
      nivo: 'oprez',
      razlog: 'Vetar može otežati trening, posebno na otvorenoj stazi.',
    };
  if (sat.uv !== null && sat.uv >= 6)
    return {
      nivo: 'oprez',
      razlog: 'UV zračenje je povišeno; razmotri hlad i drugi termin.',
    };
  if (sat.vlaznost !== null && sat.vlaznost >= 85 && osecaj >= 23)
    return {
      nivo: 'oprez',
      razlog: 'Visoka vlažnost uz toplije vreme može otežati napor.',
    };
  if (sat.kod !== null && [45, 48, 71, 73, 85].includes(sat.kod))
    return {
      nivo: 'oprez',
      razlog: 'Magla ili sneg mogu smanjiti vidljivost i prijanjanje.',
    };

  return { nivo: 'dobro', razlog: 'Uslovi pogoduju trčanju napolju.' };
}

export function najboljiTermin(
  sati: SatnaPrognoza[],
  tipTreninga = '',
): SatnaPrognoza | undefined {
  return sati
    .filter((sat) => {
      const cas = Number(sat.vreme.slice(11, 13));
      return (
        cas >= 6 && cas <= 20 && oceniUslove(sat, tipTreninga).nivo === 'dobro'
      );
    })
    .sort((a, b) => kvalitet(a) - kvalitet(b))[0];
}

function kvalitet(sat: SatnaPrognoza): number {
  return (
    Math.abs((sat.osecaj ?? sat.temperatura ?? 15) - 15) +
    (sat.padavine ?? 0) * 5 +
    (sat.verovatnoca ?? 0) / 10 +
    (sat.vetar ?? 0) / 5 +
    (sat.uv ?? 0)
  );
}
