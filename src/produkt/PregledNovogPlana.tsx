import { Flag } from 'lucide-react';
import {
  DAYS,
  formatDate,
  generatePlan,
  RACES,
  validatePlan,
} from '../../shared/logic.js';
import { formatTime } from '../../shared/pace.js';

type PotvrdjenPlan = NonNullable<ReturnType<typeof validatePlan>['value']>;

export function PregledNovogPlana({
  plan,
  treninzi,
  nazivNivoa,
}: {
  plan: PotvrdjenPlan;
  treninzi: ReturnType<typeof generatePlan>;
  nazivNivoa?: string;
}) {
  const dani = [1, 2, 3, 4, 5, 6, 0];
  return (
    <>
      <dl className="mt-novi-podaci">
        <div>
          <dt>Trka</dt>
          <dd>
            {RACES[plan.distanca]?.label}, {formatDate(plan.datum_trke)}
          </dd>
        </div>
        <div>
          <dt>Trenutna forma</dt>
          <dd>
            {nazivNivoa} · {formatTime(plan.tempo * 60)} min/km ·{' '}
            {plan.km_odjednom.toLocaleString('sr-Latn-RS')} km odjednom
          </dd>
        </div>
        <div>
          <dt>Dani treninga</dt>
          <dd>
            {dani
              .filter((dan) => plan.dani.includes(dan))
              .map((dan) => DAYS[dan])
              .join(', ')}
          </dd>
        </div>
        <div>
          <dt>Duže trčanje</dt>
          <dd>{DAYS[plan.dugi_dan]}</dd>
        </div>
      </dl>
      <h3>Prva nedelja treninga</h3>
      <ul className="mt-novi-treninzi">
        {treninzi.map((trening) => (
          <li key={trening.datum}>
            <time dateTime={trening.datum}>{formatDate(trening.datum)}</time>
            <span>{trening.tip}</span>
            <strong>{trening.plan_km.toLocaleString('sr-Latn-RS')} km</strong>
          </li>
        ))}
      </ul>
    </>
  );
}

export function RezimeNovogPlana({
  trka,
  nedelje,
  brojTreninga,
  procena,
  minimum,
}: {
  trka?: string;
  nedelje: number | null;
  brojTreninga: number;
  procena: string;
  minimum?: number;
}) {
  return (
    <aside className="mt-novi-rezime" aria-labelledby="novi-rezime">
      <h2 id="novi-rezime">
        <Flag size={21} aria-hidden="true" /> {trka ?? 'Tvoja trka'}
      </h2>
      <dl>
        <div>
          <dt>Nedelje pripreme</dt>
          <dd>{nedelje ?? '—'}</dd>
        </div>
        <div>
          <dt>Treninzi nedeljno</dt>
          <dd>{brojTreninga || '—'}</dd>
        </div>
        <div>
          <dt>Procenjeno vreme na cilju</dt>
          <dd>{procena}</dd>
        </div>
      </dl>
      {minimum !== undefined && (
        <p>Za izabrani nivo potrebno je najmanje {minimum} nedelja pripreme.</p>
      )}
    </aside>
  );
}
