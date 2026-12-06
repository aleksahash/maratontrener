import { useState } from 'react';
import { ArrowRight, CalendarDays, FileText, Footprints, TrendingUp } from 'lucide-react';
import './landing.css';

const examples = [
  { distance: '5 km', weeks: 8, runs: [3, 5, 4, 6], goal: 'Prva trka' },
  { distance: '10 km', weeks: 10, runs: [5, 7, 5, 9], goal: 'Duži korak' },
  { distance: '21,1 km', weeks: 14, runs: [7, 10, 6, 14], goal: 'Polumaraton' },
  { distance: '42,195 km', weeks: 18, runs: [8, 12, 8, 18], goal: 'Maraton' },
] as const;

export function Landing({ signedIn }: { signedIn: boolean }) {
  const [selected, setSelected] = useState(1);
  const example = examples[selected];

  return <div className="landing">
    <section className="landing-hero">
      <div className="landing-copy">
        <h1>Treniraj za trku. <span>Znaj šta je sledeće.</span></h1>
        <p>Odaberi cilj i dane za trening. Maraton trener pravi raspored koji možeš da pratiš, menjaš i beležiš iz nedelje u nedelju.</p>
        <div className="landing-actions">
          <a className="button" href={signedIn ? '/dashboard' : '/prijava'}>{signedIn ? 'Otvori dashboard' : 'Počni sa planom'} <ArrowRight size={19} /></a>
          <a className="text-link" href="#pregled">Pogledaj kako radi <span aria-hidden="true">↓</span></a>
        </div>
      </div>
      <div id="pregled" className="preview" aria-label="Interaktivni primer plana treninga">
        <div className="preview-top"><span className="preview-logo"><Footprints size={19} /> Maraton trener</span><span>Pregled primera</span></div>
        <div className="preview-body">
          <div className="preview-heading"><div><p>Izaberi trku</p><h2>{example.goal}</h2></div><span className="preview-badge">{example.weeks} nedelja</span></div>
          <div className="preview-choices" role="group" aria-label="Primer distance">
            {examples.map((item, index) => <button key={item.distance} type="button" aria-pressed={index === selected} onClick={() => setSelected(index)}>{item.distance}</button>)}
          </div>
          <div className="preview-week"><span>Primer jedne nedelje</span><span>4 treninga</span></div>
          <div className="preview-runs">{example.runs.map((distance, index) => <div key={index} className={index === 3 ? 'long-run' : ''}><span>{['Pon', 'Sre', 'Pet', 'Ned'][index]}</span><strong>{distance} km</strong><span>{index === 3 ? 'Dugo trčanje' : 'Lagano trčanje'}</span></div>)}</div>
          <div className="preview-foot"><span>Izaberi dane koji tebi odgovaraju</span><CalendarDays size={20} aria-hidden="true" /></div>
        </div>
      </div>
    </section>
    <section className="landing-features" aria-label="Šta možeš u aplikaciji">
      <div><TrendingUp aria-hidden="true" /><h2>Plan koji prati napredak</h2><p>Pregled po nedeljama, ciljni tempo, zabeleženi kilometri i završeni treninzi na jednom mestu.</p></div>
      <div><CalendarDays aria-hidden="true" /><h2>Raspored po tvom ritmu</h2><p>Izaberi dane za trčanje i dan za duži trening. Po potrebi izmeni rezultat ili dodaj aktivnost.</p></div>
      <div><FileText aria-hidden="true" /><h2>Dokumenti uz trening</h2><p>Otvori Markdown, DOCX i PDF u pregledaču i sačuvaj poslednji dokument na uređaju.</p></div>
    </section>
    <section className="landing-end"><h2>Tvoj sledeći trening počinje planom.</h2><a className="button" href={signedIn ? '/novi-plan' : '/prijava'}>Napravi plan <ArrowRight size={19} /></a></section>
  </div>;
}
