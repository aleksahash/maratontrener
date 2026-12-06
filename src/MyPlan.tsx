import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Plus } from 'lucide-react';
import type { Plan, PlanSummary, Training } from '../shared/contracts.js';
import { addDays, DAYS, RACES, daysBetween, formatDate, today, weekday } from '../shared/logic.js';
import { ApiError, api, getPlan, km, listPlans, message, planLink, planUrl } from './api.js';
import { ActivityEditor, type Editor } from './ActivityEditor.js';
import { formatTime } from '../shared/pace.js';
import './training.css';

function WeekRows({ items, dates, race, current, edit }: {
  items: Training[]; dates: string[]; race: string; current: string; edit: (item: Training) => void;
}) {
  return <ol className="course-rows">
    {dates.flatMap(date => {
      const sessions = items.filter(item => item.datum === date);
      const rows = sessions.length ? sessions : [null];
      return rows.map(item => <li key={item?.id ?? date} id={item ? 'trening-' + item.id : undefined}
        tabIndex={item ? -1 : undefined} className={'course-row' + (date === current ? ' current' : '')}>
        <time className="course-row-date" dateTime={date} aria-current={date === current ? 'date' : undefined}>
          <strong>{formatDate(date)}</strong><span>{date === current ? 'Danas' : DAYS[weekday(date)]}</span>
        </time>
        <div className="course-row-workout">
          <strong>{item?.tip ?? (date === race ? 'Dan trke' : 'Odmor')}</strong>
          {!!item?.plan_km && <p>{km(item.plan_km)} km · {item.trajanje} min</p>}
          {item?.tip.startsWith('Dugo') && item.ciljni_tempo !== null && item.ciljni_tempo > 0 &&
            <p>Ciljni tempo · {formatTime(item.ciljni_tempo, false)} min/km</p>}
          {Boolean(item?.zavrsen) && item && <p className="course-record"><Check size={15} aria-hidden="true" /> Evidentirano · {item.opcija === 'cucnjevi' ? 'Čučnjevi' : km(item.stvarno_km) + ' km'} / {km(item.stvarno_min)} min</p>}
          {item && date < current && item.plan_km > 0 && !item.zavrsen && <p>Bez evidentiranog rezultata</p>}
        </div>
        {item && date <= current && <button className="button secondary" onClick={() => edit(item)}>{item.zavrsen ? 'Uredi zapis' : 'Unesi rezultat'}</button>}
      </li>);
    })}
  </ol>;
}

function Schedule({ plan, current, edit, weekFilter, setWeekFilter, linked }: {
  plan: Plan; current: string; edit: (item: Training) => void;
  weekFilter: string; setWeekFilter: (week: string) => void; linked?: Training;
}) {
  const currentWeek = Math.max(1, 1 + Math.floor(daysBetween(plan.pocetak, current) / 7));
  const weeks = Array.from({ length: Math.max(1, 1 + Math.floor(daysBetween(plan.pocetak, plan.datum_trke) / 7)) }, (_, index) => index + 1);
  const initialWeek = linked?.nedelja ?? Math.min(currentWeek, weeks.length);
  const selected = weekFilter || String(initialWeek);
  const matchingWeeks = selected === 'all' ? weeks : [Number(selected)];

  useEffect(() => {
    if (!linked) return;
    const row = document.getElementById('trening-' + linked.id);
    row?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'center' });
  }, [linked?.id]);

  return <section className="course-schedule" aria-labelledby="schedule-title">
    <header className="schedule-controls">
      <h2 id="schedule-title">Raspored treninga</h2>
      <div className="week-controls">
        <button type="button" className="button secondary week-step" aria-label="Prethodna nedelja" disabled={selected === 'all' || Number(selected) <= 1}
          onClick={() => setWeekFilter(String(Number(selected) - 1))}><ArrowLeft size={19} aria-hidden="true" /></button>
        <select aria-label="Nedelja treninga" value={selected} onChange={event => setWeekFilter(event.target.value)}>
          {weeks.map(week => <option key={week} value={week}>Nedelja {week}{week === currentWeek ? ' · Trenutna' : ''}</option>)}
          <option value="all">Sve nedelje</option>
        </select>
        <button type="button" className="button secondary week-step" aria-label="Sledeća nedelja" disabled={selected === 'all' || Number(selected) >= weeks.length}
          onClick={() => setWeekFilter(String(Number(selected) + 1))}><ArrowRight size={19} aria-hidden="true" /></button>
      </div>
    </header>
    {matchingWeeks.map(week => {
      const first = addDays(plan.pocetak, (week - 1) * 7);
      const items = plan.treninzi.filter(item => item.nedelja === week);
      const dates = Array.from({ length: 7 }, (_, index) => addDays(first, index)).filter(date => date <= plan.datum_trke);
      const scheduled = items.filter(item => item.plan_km > 0);
      const scheduledKm = scheduled.reduce((sum, item) => sum + item.plan_km, 0);
      const done = scheduled.filter(item => item.zavrsen).length;
      const range = dates.length > 1 ? formatDate(first) + ' – ' + formatDate(dates[dates.length - 1]) : formatDate(first);
      const details = <><span>Nedelja {week} · {range}</span><span>{km(scheduledKm)} km · {done}/{scheduled.length} završeno</span></>;
      const rows = <WeekRows items={items} dates={dates} race={plan.datum_trke} current={current} edit={edit} />;

      return selected === 'all' ? <details key={week} open={week === initialWeek}>
        <summary className="week-caption">{details}</summary>{rows}
      </details> : <div key={week}>
        <p className="week-caption" aria-live="polite">{details}</p>{rows}
      </div>;
    })}
  </section>;
}

export function MyPlan({ openAccount }: { openAccount: () => void }) {
  const [data, setData] = useState<{ plans: PlanSummary[]; plan?: Plan } | null>(null);
  const [failure, setFailure] = useState<{ text: string; login: boolean } | null>(null);
  const [version, setVersion] = useState(0);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [removeError, setRemoveError] = useState('');
  const [weekFilter, setWeekFilter] = useState('');
  const current = today();
  const search = new URLSearchParams(location.search);
  const requested = search.get('id');
  const linkedId = search.get('trening');
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const plans = await listPlans();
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
  }, [current, requested, version]);

  function refresh() {
    setEditor(null);
    setFailure(null);
    setVersion(value => value + 1);
  }
  async function remove(id: number) {
    if (!confirm('Obrisati plan i sve njegove treninge?')) return;
    setDeleting(true);
    setRemoveError('');
    try {
      await api(planUrl(id), 'DELETE');
      location.assign('/moj-plan');
    } catch (error) {
      setRemoveError(message(error));
      setDeleting(false);
    }
  }
  const plan = data?.plan;
  const linked = plan?.treninzi.find(item => String(item.id) === linkedId);
  const logged = plan?.treninzi.filter(item => item.zavrsen) ?? [];
  const total = plan?.treninzi.filter(item => item.plan_km).length ?? 0;
  const done = logged.filter(item => item.plan_km).length;
  const distance = logged.reduce((sum, item) => sum + (item.stvarno_km ?? 0), 0);

  return <div className="course-workspace">
    <header className="course-top">
      <div><h1>Moj plan</h1><p>Izaberi nedelju i zabeleži završene treninge.</p></div>
      <a className="button secondary" href="/novi-plan"><Plus size={18} aria-hidden="true" /> Novi plan</a>
    </header>
    {failure ? <div className="course-paper course-inset course-empty">
      <p role="status">{failure.text}</p>
      {failure.login ? <button className="button" onClick={openAccount}>Prijava</button> : <button className="button" onClick={refresh}>Pokušaj ponovo</button>}
    </div> : !data ? <p role="status">Provera plana…</p> : !plan ?
      <div className="course-paper course-inset course-empty"><h2>Još nemaš sačuvan plan.</h2><a className="button" href="/novi-plan">Napravi novi plan</a></div> :
      <div className="course-paper course-plan">
        <header className="plan-cover">
          <div><h2>{RACES[plan.distanca].label}</h2>
            <p><time dateTime={plan.datum_trke}>{formatDate(plan.datum_trke)}</time> · {plan.grad} · {plan.dana_nedeljno} dana nedeljno</p>
          </div>
          <label>Sačuvani plan<select aria-label="Izaberi sačuvani plan" value={plan.id} onChange={event => location.assign(planLink(Number(event.target.value)))}>
            {data.plans.map(item => <option key={item.id} value={item.id}>{item.ime} · {RACES[item.distanca].label}</option>)}
          </select></label>
        </header>
        <div className="plan-ledger">
          <dl className="course-totals">
            <div><dt>Završeni treninzi</dt><dd>{done}/{total}</dd></div>
            <div><dt>Pređena kilometraža</dt><dd>{km(distance)} km</dd></div>
            <div><dt>Poeni aktivnosti</dt><dd>{logged.length * 10} XP</dd></div>
          </dl>
          <progress max={total || 1} value={done} aria-label="Završeni treninzi" />
        </div>
        <Schedule plan={plan} current={current} edit={setEditor} weekFilter={weekFilter} setWeekFilter={setWeekFilter} linked={linked} />
        <footer className="plan-manage">
          <div className="actions">
            {current >= plan.pocetak && current <= plan.datum_trke && !plan.treninzi.some(item => item.datum === current) &&
              <button className="button" onClick={() => setEditor('extra')}>Zabeleži današnju aktivnost</button>}
            <button className="button secondary" onClick={() => setEditor('name')}>Uredi ime plana</button>
            <button className="button secondary danger" disabled={deleting} onClick={() => void remove(plan.id)}>Obriši plan</button>
            <a href="/tempo" className="text-action">Izračunaj tempo za trku</a>
          </div>
          {removeError && <p role="alert">{removeError}</p>}
        </footer>
        {editor !== null && <ActivityEditor plan={plan} editor={editor} close={() => setEditor(null)} saved={refresh} />}
      </div>}
  </div>;
}
