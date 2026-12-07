import { useState } from 'react';
import { ArrowDownRight, ArrowRight, CalendarDays, ChartNoAxesColumnIncreasing, ClipboardCheck, Flag, Play } from 'lucide-react';

const dani = ['Pon', 'Uto', 'Sre', 'Čet', 'Pet', 'Sub', 'Ned'];
const demo = [
  { naslov: 'Nedeljni plan', opis: 'Tri kraća treninga i duga deonica u subotu.' },
  { naslov: 'Napredak', opis: 'Pretrčani kilometri u četiri nedelje.' },
  { naslov: 'Tempo', opis: 'Tempo na poslednja tri lagana treninga.' },
  { naslov: 'Evidencija', opis: 'Uporedi plan i rezultat posle treninga.' },
  { naslov: 'Dan trke', opis: 'Pregled cilja i obaveza pred start.' },
];
const nedeljniKilometri = [6, 0, 8, 0, 5, 14, 0];

function PrimerPrikaza({ izbor }: { izbor: number }) {
  switch (izbor) {
    case 0:
      return <div className="stupci" aria-label="Raspored po danima, u kilometrima">
        {nedeljniKilometri.map((vrednost, i) => <div key={dani[i]}>
          <span>{vrednost}</span><i style={{ height: Math.max(2, vrednost / 14 * 104) }} /><small>{dani[i]}</small>
        </div>)}
      </div>;
    case 1:
      return <ol className="demo-napredak">{[22, 25, 28, 33].map((vrednost, i) => <li key={vrednost}>
        <span>Ned. {i + 1}</span><i style={{ width: vrednost / 33 * 100 + '%' }} /><strong>{vrednost} km</strong>
      </li>)}</ol>;
    case 2:
      return <table className="demo-tempo"><thead><tr><th>Trening</th><th>Distanca</th><th>Min/km</th></tr></thead>
        <tbody><tr><th scope="row">Ponedeljak</th><td>6 km</td><td>6:06</td></tr>
          <tr><th scope="row">Sreda</th><td>8 km</td><td>5:59</td></tr>
          <tr><th scope="row">Petak</th><td>5 km</td><td>5:52</td></tr></tbody></table>;
    case 3:
      return <div className="demo-rezultat"><p><ClipboardCheck size={20} aria-hidden="true" /> Subota · Dugo trčanje</p>
        <dl><div><dt>Planirano</dt><dd>14 km</dd></div><div><dt>Pretrčano</dt><dd>13,4 km</dd></div></dl>
        <small>Napor 6/10 · Evidentirano</small></div>;
    default:
      return <div className="demo-trka"><Flag size={22} aria-hidden="true" /><div><strong>42,195 km</strong><span>Maraton · za 14 dana</span></div>
        <ul><li>Preuzmi startni broj</li><li>Pripremi isprobanu opremu</li></ul></div>;
  }
}

const koraci = [
  { naslov: 'Izaberi cilj', opis: 'Izaberi distancu i datum trke.', ikona: Flag },
  { naslov: 'Dobij raspored', opis: 'Uskladi treninge sa slobodnim danima.', ikona: CalendarDays },
  { naslov: 'Prati napredak', opis: 'Upiši rezultat i proveri oporavak.', ikona: ClipboardCheck },
];

export function Naslovna({ prijavljen }: { prijavljen: boolean }) {
  const [izbor, setIzbor] = useState(0);
  const [snimak, setSnimak] = useState(false);
  const primer = demo[izbor];
  const akcija = prijavljen ? '/novi-plan' : '/prijava?mode=registracija';
  return <>
    <section className="naslovni-uvod" aria-labelledby="slogan">
      <div className="naslovni-tekst">
        <h1 id="slogan">Od prvog<br />koraka do <em>cilja.</em></h1>
        <p>Priprema za trku po tvom rasporedu. Planiraj treninge, beleži kilometre i pronađi tempo koji možeš da održiš.</p>
        <div className="red-akcija"><a className="dugme" href={akcija}>Napravi plan <ArrowRight size={20} /></a>
          <a className="tekst-veza" href="#prikaz">Pogledaj kako radi <ArrowDownRight size={18} /></a></div>
        <ul className="distance" aria-label="Podržane distance"><li>5 km</li><li>10 km</li><li>Polumaraton</li><li>Maraton</li></ul>
      </div>
      <figure className="naslovna-slika"><img src="/trka-staza.webp" fetchPriority="high" alt="Trkač trenira na atletskoj stazi" /></figure>
    </section>
    <section id="prikaz" className="naslovni-prikaz omotac">
      <div className="prikaz-naslov"><h2>Tvoja priprema<br />na jednom mestu.</h2><p>Zaviri u raspored, napredak i pripremu za dan trke.</p></div>
      <div className="demo">
        <div className="demo-izbor" role="group" aria-label="Primeri prikaza">
          {demo.map((tab, index) => <button key={tab.naslov} type="button" aria-pressed={izbor === index} onClick={() => setIzbor(index)}>
            {tab.naslov}<ArrowRight size={18} aria-hidden="true" /></button>)}
        </div>
        <div className="demo-sadrzaj" aria-live="polite">
          <div><h3>{primer.naslov}</h3><p>{primer.opis} <span>Primer prikaza</span></p></div>
          <PrimerPrikaza izbor={izbor} />
        </div>
      </div>
    </section>
    <section className="naslovni-koraci omotac" id="koraci" aria-labelledby="kako">
      <h2 id="kako">Kako izgleda priprema?</h2>
      <ol className="tok-pripreme">{koraci.map(({ naslov, opis, ikona: Ikona }, i) => <li key={naslov}>
        <span className="tok-broj">0{i + 1}</span><span className="tok-oznaka"><Ikona aria-hidden="true" size={26} /></span>
        <h3>{naslov}</h3><p>{opis}</p>
      </li>)}</ol>
    </section>
    <section className="naslovni-alati omotac">
      <div><ChartNoAxesColumnIncreasing size={34} aria-hidden="true" /><h2>Isplaniraj svoj tempo.</h2>
        <p>Izračunaj prolazna vremena i odredi kad ćeš uzeti okrepu na dugom treningu ili trci.</p>
        <a className="dugme-sporedno" href="/tempo">Otvori alate <ArrowRight size={18} /></a></div>
      {snimak ? <video className="korak-film" controls autoPlay playsInline src="/korak.mp4" aria-label="Od plana do cilja, prikaz nedelje treninga" />
        : <button className="film-pokreni" type="button" onClick={() => setSnimak(true)}><Play size={28} aria-hidden="true" /> Pogledaj animaciju rasporeda</button>}
    </section>
    <section className="naslovni-zavrsetak"><div className="omotac"><h2>Koja je tvoja sledeća trka?</h2>
      <a className="dugme" href={akcija}>Napravi plan <ArrowRight size={20} /></a></div></section>
  </>;
}
