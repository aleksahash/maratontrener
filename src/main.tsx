import { Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, UserRound } from 'lucide-react';
import { Account } from './Account.js';
import { Home } from './Home.js';
import { MyPlan } from './MyPlan.js';
import { NewPlan } from './NewPlan.js';
import { api, message } from './api.js';
import './style.css';

const Documents = lazy(() => import('./Documents.js'));
const pages = [
  ['/', 'Početna'], ['/novi-plan', 'Novi plan'], ['/moj-plan', 'Moj plan'], ['/dokumenti', 'Dokumenti'],
] as const;

function App() {
  const path = location.pathname;
  const page = pages.find(([href]) => href === path);
  const [open, setOpen] = useState(new URLSearchParams(location.search).get('panel') === 'profil');
  const [name, setName] = useState<string | null>(null);
  const [failure, setFailure] = useState('');
  useEffect(() => {
    document.title = (page?.[1] ?? 'Stranica nije pronađena') + ' · Maraton trener';
    const url = new URL(location.href);
    url.searchParams.delete('panel');
    if (url.href !== location.href) history.replaceState(null, '', url);
    void api<{ korisnicko_ime: string | null }>('/api/profil')
      .then(profile => setName(profile.korisnicko_ime)).catch(error => setFailure(message(error)));
  }, [page]);
  const openAccount = () => setOpen(true);
  return <>
    <a className="skip" href="#sadrzaj">Pređi na sadržaj</a>
    <header><div className="shell top">
      <a href="/" className="brand" aria-label="Maraton trener, početna"><span className="brand-mark"><Activity size={24} aria-hidden="true" /></span> MARATON <strong>TRENER</strong></a>
      <nav aria-label="Glavna navigacija">{pages.map(([href, label]) =>
        <a key={href} href={href} aria-current={href === path ? 'page' : undefined}>{label}</a>)}
        <button id="account-link" aria-haspopup="dialog" onClick={openAccount}><UserRound size={17} aria-hidden="true" />{name || 'Nalog'}</button>
      </nav>
    </div></header>
    <main id="sadrzaj" className="shell" tabIndex={-1}>
      {path === '/' && <Home openAccount={openAccount} />}
      {path === '/novi-plan' && <NewPlan openAccount={openAccount} />}
      {path === '/moj-plan' && <MyPlan openAccount={openAccount} />}
      {path === '/dokumenti' && <Suspense fallback={<p role="status">Učitavanje pregleda…</p>}><Documents /></Suspense>}
      {!page && <><h1>Stranica nije pronađena</h1><a href="/">Povratak na početnu</a></>}
    </main>
    <footer className="shell"><span>Maraton trener</span><span>5 km · 10 km · 21,1 km · 42,195 km</span></footer>
    {open && <Account name={name} failure={failure} close={() => setOpen(false)} />}
  </>;
}

createRoot(document.getElementById('root')!).render(<App />);
