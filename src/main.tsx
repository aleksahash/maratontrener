import { Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, UserRound } from 'lucide-react';
import { Account } from './Account.js';
import { Home } from './Home.js';
import { MyPlan } from './MyPlan.js';
import { NewPlan } from './NewPlan.js';
import { api, message } from './api.js';
import './style.css';
import './auth.css';

const Documents = lazy(() => import('./Documents.js'));
const pages = [
  ['/', 'Početna'], ['/novi-plan', 'Novi plan'], ['/moj-plan', 'Moj plan'], ['/dokumenti', 'Dokumenti'],
] as const;

function App() {
  const path = location.pathname;
  const page = pages.find(([href]) => href === path);
  const [name, setName] = useState<string | null>(null);
  const [failure, setFailure] = useState('');
  useEffect(() => {
    document.title = (page?.[1] ?? (path === '/prijava' ? 'Prijava' : path === '/registracija' ? 'Registracija' : 'Stranica nije pronađena')) + ' · Maraton trener';
    const url = new URL(location.href);
    if (url.searchParams.get('panel') === 'profil') { location.replace('/prijava'); return; }
    void api<{ korisnicko_ime: string | null }>('/api/profil')
      .then(profile => setName(profile.korisnicko_ime)).catch(error => setFailure(message(error)));
  }, [page]);
  const openAccount = () => { location.assign('/prijava'); };
  const authPage = path === '/prijava' || path === '/registracija';
  return <>
    <a className="skip" href="#sadrzaj">Pređi na sadržaj</a>
    <header><div className="shell top">
      <a href="/" className="brand" aria-label="Maraton trener, početna"><span className="brand-mark"><Activity size={24} aria-hidden="true" /></span> MARATON <strong>TRENER</strong></a>
      <nav aria-label="Glavna navigacija">{pages.map(([href, label]) =>
        <a key={href} href={href} aria-current={href === path ? 'page' : undefined}>{label}</a>)}
        <a id="account-link" href="/prijava"><UserRound size={17} aria-hidden="true" />{name || 'Prijava'}</a>
      </nav>
    </div></header>
    <main id="sadrzaj" className="shell" tabIndex={-1}>
      {path === '/' && <Home openAccount={openAccount} />}
      {path === '/novi-plan' && <NewPlan openAccount={openAccount} />}
      {path === '/moj-plan' && <MyPlan openAccount={openAccount} />}
      {path === '/dokumenti' && <Suspense fallback={<p role="status">Učitavanje pregleda…</p>}><Documents /></Suspense>}
      {authPage && <Account mode={path === '/prijava' ? 'prijava' : 'registracija'} name={name} failure={failure} />}
      {!page && !authPage && <><h1>Stranica nije pronađena</h1><a href="/">Povratak na početnu</a></>}
    </main>
    <footer className="shell"><span>Maraton trener</span><span>5 km · 10 km · 21,1 km · 42,195 km</span></footer>
  </>;
}

createRoot(document.getElementById('root')!).render(<App />);
