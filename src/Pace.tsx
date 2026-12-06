import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ClipboardCopy, Play, Printer } from 'lucide-react';
import { calculatePace, formatTime, type PaceStrategy } from '../shared/pace.js';
import './pace.css';

const distances = [
  { km: 5, label: '5 km', minutes: 25 },
  { km: 10, label: '10 km', minutes: 50 },
  { km: 21.0975, label: 'Polumaraton', minutes: 105 },
  { km: 42.195, label: 'Maraton', minutes: 210 },
] as const;
const distanceLabel = new Intl.NumberFormat('sr-Latn-RS', { maximumFractionDigits: 4 });
const strategyLabels = {
  ravnomerno: 'Ravnomerno',
  'brzi-finis': 'Brži finiš',
} satisfies Record<PaceStrategy, string>;

function timeFields(total: number) {
  return {
    hours: String(Math.floor(total / 3600)),
    minutes: String(Math.floor(total / 60) % 60),
    seconds: String(total % 60),
  };
}

function initialSettings(compact: boolean) {
  const query = new URLSearchParams(compact ? '' : location.search);
  const race = distances.find(option => option.km === Number(query.get('distanca'))) ?? distances[3];
  const goal = Number(query.get('cilj'));
  const total = Number.isInteger(goal) && goal > 0 && goal < 86400 ? goal : race.minutes * 60;
  const defaultInterval = race.km < 12 ? 1 : 5;
  const selectedInterval = Number(query.get('deonica'));
  const interval = [1, 2, 5].includes(selectedInterval) ? selectedInterval : defaultInterval;
  const strategy: PaceStrategy = query.get('strategija') === 'brzi-finis' ? 'brzi-finis' : 'ravnomerno';
  return { race, interval, strategy, time: timeFields(total) };
}

function StrategyExample() {
  const [playing, setPlaying] = useState(false);
  const [allowMotion, setAllowMotion] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const start = useRef<HTMLButtonElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    function update() {
      setAllowMotion(!motion.matches);
      if (motion.matches) {
        video.current?.pause();
        setPlaying(false);
      }
    }
    motion.addEventListener('change', update);
    return () => motion.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (playing) video.current?.focus();
  }, [playing]);

  function close() {
    video.current?.pause();
    setPlaying(false);
    requestAnimationFrame(() => start.current?.focus());
  }

  function play() {
    setPlaying(true);
    void video.current?.play().catch(() => {
      // Native playback controls remain available when direct playback is unavailable.
    });
  }

  return <aside className="race-example race-no-print" aria-labelledby="strategy-example-title">
    <div>
      <h2 id="strategy-example-title">Kako izgleda brži finiš?</h2>
      <p>Za maraton od 3:30:00, prođi polovinu za 1:47:06. Drugu polovinu pretrči za 1:42:54.</p>
      {allowMotion && (playing
        ? <button type="button" className="race-plain-action" onClick={close}>Zatvori animaciju</button>
        : <button type="button" className="race-plain-action" ref={start} onClick={play}><Play size={16} aria-hidden="true" /> Pusti animaciju</button>)}
    </div>
    {allowMotion && <video ref={video} hidden={!playing} tabIndex={0} controls muted playsInline preload="none"
      poster="/pace-motion.webp" src="/pace-motion.mp4" width={672} height={320}
      aria-label="Primer bržeg finiša za maraton od tri sata i trideset minuta" />}
    {!playing && <img src="/pace-motion.webp" alt="" width={672} height={320} loading="lazy" />}
  </aside>;
}

export function PaceCalculator({ compact = false }: { compact?: boolean }) {
  const [settings, setSettings] = useState(() => initialSettings(compact));
  const [showShare, setShowShare] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const shareField = useRef<HTMLInputElement>(null);
  const { race, time, interval, strategy } = settings;
  const { hours, minutes, seconds } = time;
  const total = Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
  const valid = [hours, minutes, seconds].every(part => /^\d{1,2}$/.test(part)) &&
    Number(hours) <= 23 && Number(minutes) <= 59 && Number(seconds) <= 59 && total > 0;
  const result = valid ? calculatePace(race.km, total, interval, strategy) : null;
  const firstSplit = result?.splits[0];
  const details = new URLSearchParams({
    distanca: String(race.km), cilj: String(total), deonica: String(interval), strategija: strategy,
  });
  const detailPath = '/tempo?' + details.toString();
  const shareUrl = new URL(detailPath, location.origin).href;

  function update(next: Partial<typeof settings>) {
    setSettings(current => ({ ...current, ...next }));
    setShareStatus('');
  }

  function choose(next: typeof race) {
    if (next === race) return;
    update({ race: next, time: timeFields(next.minutes * 60) });
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareStatus('Link je kopiran.');
    } catch {
      shareField.current?.select();
      setShareStatus('Link je označen za kopiranje.');
    }
  }

  return <div className={compact ? 'race-workspace race-compact' : 'race-workspace'}>
    <div className="race-inputs race-no-print">
      <fieldset>
        <legend>Distanca</legend>
        <div className="race-choice-grid">
          {distances.map(option => <button type="button" key={option.km} aria-pressed={option === race}
            onClick={() => choose(option)}>{option.label}</button>)}
        </div>
      </fieldset>
      <fieldset>
        <legend>Ciljno vreme</legend>
        <div className="race-time-fields">
          <label>Sati <input type="number" inputMode="numeric" min={0} max={23} value={hours}
            onChange={event => update({ time: { ...time, hours: event.target.value } })} /></label>
          <label>Minuti <input type="number" inputMode="numeric" min={0} max={59} value={minutes}
            onChange={event => update({ time: { ...time, minutes: event.target.value } })} /></label>
          <label>Sekunde <input type="number" inputMode="numeric" min={0} max={59} value={seconds}
            onChange={event => update({ time: { ...time, seconds: event.target.value } })} /></label>
        </div>
      </fieldset>
      {!valid && <p className="race-error" role="status">Unesi vreme od 0:00:01 do 23:59:59.</p>}
      {!compact && <fieldset>
        <legend>Strategija</legend>
        <div className="race-strategies">
          {(Object.keys(strategyLabels) as PaceStrategy[]).map(option => <label key={option}>
            <input type="radio" name="race-strategy" checked={option === strategy}
              onChange={() => update({ strategy: option })} /> {strategyLabels[option]}
          </label>)}
        </div>
        <p className="race-hint">{strategy === 'ravnomerno'
          ? 'Isti tempo od starta do cilja.'
          : 'Prvih 50% distance za 51% vremena, ostatak za 49%.'}</p>
      </fieldset>}
      {compact && <>
        {firstSplit && <p>Prolaz na {distanceLabel.format(firstSplit.distance)} km: <strong>{formatTime(firstSplit.elapsed)}</strong></p>}
        <a className="race-plain-action" href={result ? detailPath : '/tempo'}>Otvori kalkulator međuvremena <ArrowRight size={17} aria-hidden="true" /></a>
      </>}
    </div>
    {!compact && <section className="race-card" aria-labelledby="race-card-title">
      <header className="race-card-head">
        <div>
          <h2 id="race-card-title">Međuvremena</h2>
          <p>{race.label} · {strategyLabels[strategy]}</p>
        </div>
        <label className="race-no-print">Deonica<select value={interval}
          onChange={event => update({ interval: Number(event.target.value) })}>
          <option value="1">1 km</option><option value="2">2 km</option><option value="5">5 km</option>
        </select></label>
      </header>
      {result ? <>
        <dl className="race-metrics" aria-live="polite">
          <div><dt>Prosečan tempo</dt><dd>{formatTime(result.pace, false)} <small>min/km</small></dd></div>
          <div><dt>Prva polovina</dt><dd>{formatTime(result.firstHalf)}</dd></div>
          <div><dt>Druga polovina</dt><dd>{formatTime(result.secondHalf)}</dd></div>
        </dl>
        <div className="race-card-actions race-no-print">
          <button type="button" onClick={() => window.print()}><Printer size={17} aria-hidden="true" /> Štampaj karticu</button>
          <button type="button" aria-expanded={showShare}
            onClick={() => setShowShare(open => !open)}><ClipboardCopy size={17} aria-hidden="true" /> Podeli plan tempa</button>
        </div>
        {showShare && <div className="race-share race-no-print">
          <label>Link do kartice<input ref={shareField} type="url" readOnly value={shareUrl} /></label>
          <button type="button" onClick={() => void copyLink()}>Kopiraj link</button>
          {shareStatus && <p role="status">{shareStatus}</p>}
        </div>}
        <table>
          <thead><tr><th scope="col">Distanca</th><th scope="col">Deonica</th><th scope="col">Ukupno</th></tr></thead>
          <tbody>{result.splits.map((split, index) => <tr key={split.distance}>
            <th scope="row">{index === result.splits.length - 1 ? 'Cilj · ' : ''}{distanceLabel.format(split.distance)} km</th>
            <td>{formatTime(split.segment)}</td><td>{formatTime(split.elapsed)}</td>
          </tr>)}</tbody>
        </table>
      </> : <p className="race-card-empty">Međuvremena se prikazuju kada uneseš važeće ciljno vreme.</p>}
    </section>}
  </div>;
}

export function Pace() {
  return <div className="race-page">
    <header className="race-intro race-no-print">
      <h1>Kalkulator tempa</h1>
      <p>Podesi cilj trke, uporedi strategije i pripremi karticu za dan starta.</p>
    </header>
    <PaceCalculator />
    <StrategyExample />
  </div>;
}

