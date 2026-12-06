import { useEffect, useState } from 'react';
import { CalendarDays, Check, Plus } from 'lucide-react';
import type { Plan, PlanSummary, Training } from '../shared/contracts.js';
import { RACES, daysBetween, formatDate, today } from '../shared/logic.js';
import { ApiError, api, getPlan, km, listPlans, message, planLink, planUrl } from './api.js';
import { ActivityEditor, type Editor } from './ActivityEditor.js';
import { formatTime } from '../shared/pace.js';

function Schedule({ plan, current, edit, weekFilter, setWeekFilter }: {
  plan: Plan; current: string; edit: (item: Training) => void; weekFilter: string; setWeekFilter: (week: string) => void;
}) {
  const groups = Map.groupBy(plan.treninzi, item => item.nedelja);
  const currentWeek = Math.max(1, 1 + Math.floor(daysBetween(plan.pocetak, current) / 7));
  const weeks = [...groups.keys()].sort((a, b) => a - b);
  const initialWeek = weeks.find(week => week >= currentWeek) ?? weeks.at(-1) ?? 1;
  const selected = weekFilter || String(initialWeek);
  const matchingWeeks = selected === 'all' ? weeks : weeks.filter(week => String(week) === selected);
  return <section id="raspored" className="schedule" aria-labelledby="schedule-title">
    <div className="schedule-heading split wrap"><h2 id="schedule-title">Raspored treninga</h2>
      {weeks.length > 1 && <label>Nedelja<select value={selected} onChange={event => setWeekFilter(event.target.value)}>
        {weeks.map(week => <option key={week} value={week}>{week}{week === currentWeek ? ' · Trenutna' : ''}</option>)}
        <option value="all">Sve nedelje</option>
      </select></label>}
    </div>
    {!weeks.length && <p>Nema treninga u ovom planu.</p>}
    {matchingWeeks.map(week => {
      const rows = groups.get(week) ?? [];
      const scheduledKm = rows.reduce((sum, item) => sum + item.plan_km, 0);
      return <details key={`${selected}-${week}`} open={selected !== 'all' || week === initialWeek}>
      <summary>Nedelja {week} · {km(scheduledKm)} km · {rows.filter(item => item.zavrsen).length}/{rows.length} evidentirano</summary>
      {rows.map(item => <div key={item.id} className={'session' + (item.datum === current ? ' today' : '')}>
        <div><time dateTime={item.datum} className="session-date">{item.datum === current ? 'Danas · ' : ''}{formatDate(item.datum)}</time>
          <strong>{item.tip}</strong>
          {item.plan_km > 0 && <p className="small">Plan {km(item.plan_km)} km · {item.trajanje} min</p>}
          {item.tip === 'Dugo trčanje' && item.ciljni_tempo !== null && item.ciljni_tempo > 0 &&
            <p className="small">Ciljni tempo · {formatTime(item.ciljni_tempo, false)} min/km</p>}
          {Boolean(item.zavrsen) && <p className="small done"><Check size={15} aria-hidden="true" /> Evidentirano · {item.opcija === 'cucnjevi' ? 'Čučnjevi' : km(item.stvarno_km) + ' km'} / {km(item.stvarno_min)} min</p>}
          {item.datum < current && item.plan_km > 0 && !item.zavrsen && <p className="small">Bez evidentiranog rezultata</p>}
        </div>
        {item.datum <= current && <button className="button secondary" onClick={() => edit(item)}>{item.zavrsen ? 'Uredi zapis' : 'Unesi rezultat'}</button>}
      </div>)}
    </details>;
    })}
  </section>;
}

export function MyPlan({ openAccount }: { openAccount: () => void }) {
  const [data, setData] = useState<{ plans: PlanSummary[]; plan?: Plan } | null>(null);
  const [failure, setFailure] = useState<{ text: string; login: boolean } | null>(null);
  const [version, setVersion] = useState(0);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [weekFilter, setWeekFilter] = useState('');
  const current = today();
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const plans = await listPlans();
        const requested = new URLSearchParams(location.search).get('id');
        const selected = plans.find(item => String(item.id) === requested)
          ?? plans.find(item => item.datum_trke >= current) ?? plans[0];
        const plan = selected ? await getPlan(selected.id) : undefined;
        if (active) setData({ plans, plan });
      } catch (error) {
        if (active) setFailure({ text: message(error), login: error instanceof ApiError && error.status === 401 });
      }
    }
    void load();
    return () => { active = false; };
  }, [current, version]);

  function refresh() {
    setEditor(null);
    setData(null);
    setFailure(null);
    setVersion(value => value + 1);
  }
  async function remove(id: number) {
    if (!confirm('Obrisati plan i sve njegove treninge?')) return;
    setDeleting(true);
    try {
      await api(planUrl(id), 'DELETE');
      location.assign('/moj-plan');
    } catch (error) {
      alert(message(error));
      setDeleting(false);
    }
  }
  const plan = data?.plan;
  const logged = plan?.treninzi.filter(item => item.zavrsen) ?? [];
  const total = plan?.treninzi.filter(item => item.plan_km).length ?? 0;
  const done = logged.filter(item => item.plan_km).length;
  const distance = logged.reduce((sum, item) => sum + (item.stvarno_km ?? 0), 0);

  return <>
    <section className="heading split wrap"><div><h1>Moj plan</h1><p>Pregledaj nedeljni raspored i zabeleži završene treninge.</p></div>
      <a className="button secondary" href="/novi-plan"><Plus size={18} aria-hidden="true" /> Novi plan</a>
    </section>
    {failure ? <div id="plan-status" role="status">{failure.text}{' '}
      {failure.login ? <button className="button" onClick={openAccount}>Prijava</button> : <button className="button" onClick={refresh}>Pokušaj ponovo</button>}
    </div> : !data ? <p id="plan-status" role="status">Provera plana…</p> : !plan ?
      <div id="plan-status" role="status"><p>Još nemaš sačuvan plan.</p><a className="button" href="/novi-plan">Napravi novi plan</a></div> :
      <section id="plan-content">
        <article className="panel plan-summary">
          <select aria-label="Izaberi sačuvani plan" value={plan.id} onChange={event => location.assign(planLink(Number(event.target.value)))}>
            {data.plans.map(item => <option key={item.id} value={item.id}>{item.ime} · {RACES[item.distanca].label}</option>)}
          </select>
          <div className="icon-heading"><CalendarDays aria-hidden="true" /><h2>{RACES[plan.distanca].label}</h2></div>
          <p>Trka <time dateTime={plan.datum_trke}>{formatDate(plan.datum_trke)}</time> · Beograd · {plan.dana_nedeljno} dana nedeljno</p>
          <div className="stats">
            <div><strong>{done}/{total}</strong>Završeni treninzi</div>
            <div><strong>{km(distance)} km</strong>Pređena kilometraža</div>
            <div><strong>{logged.length * 10} XP</strong>Poeni aktivnosti</div>
          </div>
          <progress max={total || 1} value={done} aria-label="Završeni treninzi" />
          <div className="actions">
            {current >= plan.pocetak && current <= plan.datum_trke && !plan.treninzi.some(item => item.datum === current) &&
              <button className="button" onClick={() => setEditor('extra')}>Zabeleži današnju aktivnost</button>}
            <button className="button secondary" onClick={() => setEditor('name')}>Uredi ime plana</button>
            <button className="button secondary danger" disabled={deleting} onClick={() => void remove(plan.id)}>Obriši plan</button>
          </div>
          <a href="/tempo" className="text-action">Izračunaj tempo za trku</a>
        </article>
        <Schedule plan={plan} current={current} edit={setEditor} weekFilter={weekFilter} setWeekFilter={setWeekFilter} />
        {editor !== null && <ActivityEditor plan={plan} editor={editor} close={() => setEditor(null)} saved={refresh} />}
      </section>}
  </>;
}
