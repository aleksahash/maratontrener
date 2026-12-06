import { useRef, useState } from 'react';
import { ArrowRight, CalendarRange, FileText, Pause, Play, Timer } from 'lucide-react';
import { PaceCalculator } from './Pace.js';
import './landing.css';

const features = [
  { href: '/novi-plan', icon: CalendarRange, title: 'Isplaniraj nedelju', text: 'Uskladi pripremu sa datumom trke, formom i danima kada možeš da trčiš.' },
  { href: '/tempo', icon: Timer, title: 'Odredi tempo', text: 'Pretvori ciljno vreme u tempo po kilometru i prolaze kroz deonice.' },
  { href: '/dokumenti', icon: FileText, title: 'Otvori beleške', text: 'Čitaj svoje beleške i uputstva za trening u Markdown i DOCX formatu.' },
] as const;

function PaceMotion() {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failure, setFailure] = useState(false);

  async function toggle() {
    const player = video.current;
    if (!player) return;
    if (!player.paused) { player.pause(); return; }
    setFailure(false);
    try { await player.play(); }
    catch { setFailure(true); }
  }

  return <figure className="motion-preview">
    <video id="pace-demo" ref={video} muted playsInline preload="none" poster="/pace-motion.webp"
      aria-label="Prikaz međuvremena za maraton od tri sata i trideset minuta" src="/pace-motion.mp4"
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
    <figcaption><p>Primer ravnomernih prolaza za maraton od 3:30.</p>
      <button className="button secondary" type="button" aria-controls="pace-demo" onClick={() => void toggle()}>
        {playing ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
        {playing ? 'Pauziraj animaciju' : 'Pusti animaciju'}
      </button>
      {failure && <p role="status">Animacija trenutno nije dostupna.</p>}
    </figcaption>
  </figure>;
}

export function Landing({ signedIn }: { signedIn: boolean }) {
  return <div className="home-page">
    <section className="hero">
      <div className="hero-copy">
        <h1>Trči prema <em>svom cilju.</em></h1>
        <p>Plan pripreme za tvoju sledeću trku. Izaberi distancu, trči po rasporedu i vidi kako napreduješ iz nedelje u nedelju.</p>
        <div className="actions">
          <a className="button" id="hero-action" href={signedIn ? '/dashboard' : '/novi-plan'}>
            {signedIn ? 'Otvori pregled' : 'Napravi plan treninga'} <ArrowRight size={19} aria-hidden="true" />
          </a>
          <a className="text-action" href="#ciljni-tempo">Izračunaj tempo</a>
        </div>
      </div>
      <figure className="hero-visual">
        <img src="/marathon-hero.webp" width={960} height={1200} alt="" fetchPriority="high" />
        <figcaption>5 km <span>10 km</span> 21,1 km <span>42,195 km</span></figcaption>
      </figure>
    </section>
    <section className="feature-strip" aria-label="Alati za pripremu">
      {features.map(({ href, icon: Icon, title, text }) => <a key={href} href={href}>
        <Icon aria-hidden="true" /><div><h2>{title}</h2><p>{text}</p></div><ArrowRight size={18} aria-hidden="true" />
      </a>)}
    </section>
    <section id="ciljni-tempo" className="home-pace" aria-labelledby="home-pace-title">
      <div className="pace-intro"><h2 id="home-pace-title">Kojim tempom do cilja?</h2>
        <p>Unesi vreme koje želiš da istrčiš. Dobijeni tempo je prosečna brzina koju treba da držiš kroz trku.</p>
        <PaceMotion />
      </div>
      <PaceCalculator compact />
    </section>
  </div>;
}
