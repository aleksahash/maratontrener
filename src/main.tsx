import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, ArrowUpRight, CalendarRange, FileText, Gauge, House, ListChecks, Plus, UserRound } from 'lucide-react';
import { api, message } from './api.js';
import { Naslovna } from './produkt/Naslovna.js';
import { Ulaz, type Profil } from './produkt/Ulaz.js';
import './fonts.css';
import './produkt/izgled.css';

const Pregled = lazy(() => import('./produkt/Pregled.js').then(modul => ({ default: modul.Pregled })));
const Dnevnik = lazy(() => import('./produkt/Dnevnik.js').then(modul => ({ default: modul.Dnevnik })));
const Raspored = lazy(() => import('./produkt/Raspored.js').then(modul => ({ default: modul.Raspored })));
const NoviPlan = lazy(() => import('./produkt/NoviPlan.js').then(modul => ({ default: modul.NoviPlan })));
const Alati = lazy(() => import('./produkt/Alati.js').then(modul => ({ default: modul.Alati })));
const Beleznica = lazy(() => import('./produkt/Beleznica.js'));

const radne = [
  ['/dashboard', 'Pregled', House],
  ['/moj-plan', 'Plan treninga', CalendarRange],
  ['/dnevnik', 'Dnevnik', ListChecks],
  ['/tempo', 'Alati', Gauge],
  ['/dokumenti', 'Dokumenti', FileText],
] as const;
const javne = [['/', 'Početna'], ['/tempo', 'Alati'], ['/prijava', 'Prijava']] as const;
const putanja = location.pathname === '/pregled' ? '/dashboard' : location.pathname.replace(/\/$/u, '') || '/';
const zasticena = radne.some(([url]) => url === putanja && url !== '/tempo') || putanja === '/novi-plan';
const oznaka = [...radne, ...javne, ['/novi-plan', 'Novi plan']].find(([url]) => url === putanja)?.[1];
const prijava = (url: string) => '/prijava?' + new URLSearchParams({ povratak: url });

function odrediste() {
  const url = new URLSearchParams(location.search).get('povratak');
  if (!url) return '/dashboard';
  try {
    const cilj = new URL(url, location.origin);
    if (cilj.origin === location.origin &&
        (radne.some(([radna]) => radna === cilj.pathname) || cilj.pathname === '/novi-plan')) {
      return cilj.pathname + cilj.search;
    }
  } catch { /* Neispravna povratna adresa vodi na pregled. */ }
  return '/dashboard';
}

function Znak() {
  return <a className="znak" href="/" aria-label="Maratontrener, početna"><span><Activity size={21} aria-hidden="true" /></span>Maratontrener</a>;
}

function App() {
  const [stanje, setStanje] = useState<{ profil: Profil | null; greska: string; ucitavanje: boolean }>({
    profil: null, greska: '', ucitavanje: true,
  });
  const [pokusaj, setPokusaj] = useState(0);
  useEffect(() => {
    document.title = (oznaka ?? 'Stranica nije pronađena') + ' · Maratontrener';
    let aktivan = true;
    void api<Profil>('/api/profil').then(profil => {
      if (!aktivan) return;
      if (zasticena && !profil.korisnicko_ime) {
        location.replace(prijava(putanja + location.search));
        return;
      }
      setStanje({ profil, greska: '', ucitavanje: false });
    }).catch(error => {
      if (aktivan) setStanje({ profil: null, greska: message(error), ucitavanje: false });
    });
    return () => { aktivan = false; };
  }, [pokusaj]);

  const prijavljen = Boolean(stanje.profil?.korisnicko_ime);
  const radniDeo = zasticena || (putanja === '/tempo' && prijavljen);
  let sadrzaj: ReactNode;
  if (zasticena && !prijavljen) {
    sadrzaj = stanje.greska ? <div role="alert" className="prazno"><p>{stanje.greska}</p>
      <button className="dugme" onClick={() => { setStanje({ profil: null, greska: '', ucitavanje: true }); setPokusaj(pokusaj + 1); }}>Pokušaj ponovo</button></div>
      : <p role="status">Proveravamo nalog…</p>;
  } else {
    switch (putanja) {
      case '/': sadrzaj = <Naslovna prijavljen={prijavljen} />; break;
      case '/prijava': sadrzaj = <Ulaz {...stanje} povratak={odrediste()} />; break;
      case '/dashboard': sadrzaj = <Pregled ime={stanje.profil?.ime ?? stanje.profil?.korisnicko_ime ?? ''} />; break;
      case '/moj-plan': sadrzaj = <Raspored />; break;
      case '/novi-plan': sadrzaj = <NoviPlan />; break;
      case '/dnevnik': sadrzaj = <Dnevnik />; break;
      case '/tempo': sadrzaj = <Alati prijavljen={prijavljen} />; break;
      case '/dokumenti': sadrzaj = <Beleznica />; break;
      default: sadrzaj = <section className="omotac prazno"><h1>Stranica nije pronađena</h1>
        <a className="dugme" href="/">Vrati se na početnu</a></section>;
    }
  }
  const glavno = <main id="sadrzaj" tabIndex={-1} className={radniDeo ? 'radni-sadrzaj' : putanja === '/tempo' ? 'omotac javni-alati' : undefined}>
    <Suspense fallback={<p role="status">Učitavamo stranicu…</p>}>{sadrzaj}</Suspense>
  </main>;

  return <><a className="preskoci" href="#sadrzaj">Pređi na sadržaj</a>
    {radniDeo ? <div className="radni-okvir">
      <aside className="radna-traka"><Znak />
        <nav aria-label="Glavna navigacija">{radne.map(([url, naziv, Ikona]) =>
          <a key={url} href={url} aria-current={url === putanja ? 'page' : undefined}><Ikona size={20} aria-hidden="true" />{naziv}</a>)}
        </nav>
        <a className="dugme novi-precica" href="/novi-plan"><Plus size={19} /> Novi plan</a>
        <a className="nalog-precica" href="/prijava"><UserRound size={20} aria-hidden="true" /> Moj nalog</a>
      </aside>{glavno}</div> : <>
      <header className="javna-traka"><div className="omotac"><Znak /><nav aria-label="Glavna navigacija">
        <a href={putanja === '/' ? '#prikaz' : '/#prikaz'}>Kako radi</a><a href="/tempo">Alati</a>
        <a className="dugme-sporedno" href={prijavljen ? '/dashboard' : '/prijava'}>{prijavljen ? 'Moj pregled' : 'Prijava'}<ArrowUpRight size={16} /></a>
      </nav></div></header>{glavno}
      <footer className="javno-podnozje"><div className="omotac"><Znak /><nav aria-label="Dno stranice">
        <a href="/#koraci">Kako radi</a><a href="/tempo">Alati za trkače</a><a href={prijavljen ? '/dashboard' : '/prijava'}>Moj nalog</a>
      </nav></div></footer>
    </>}
  </>;
}

createRoot(document.getElementById('root')!).render(<App />);
