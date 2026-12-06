import { Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, UserRound } from 'lucide-react';
import { Account } from './Account.js';
import { Home } from './Home.js';
import { Landing } from './Landing.js';
import { MyPlan } from './MyPlan.js';
import { NewPlan } from './NewPlan.js';
import { api, message } from './api.js';
import './style.css';
import './auth.css';

const Documents = lazy(() => import('./Documents.js'));
const pages = [
  ['/dashboard', 'Pregled'], ['/novi-plan', 'Novi plan'], ['/moj-plan', 'Moj plan'], ['/dokumenti', 'Dokumenti'],
] as const;

function openAccount() { location.assign('/prijava'); }

function App() {
  const path = location.pathname;
  const page = pages.find(([href]) => href === path);
  const [name, setName] = useState<string | null>(null);
  const [failure, setFailure] = useState('');
  useEffect(() => {
    document.title = (page?.[1] ?? (path === '/' ? 'Početna' : path === '/prijava' ? 'Prijava' : 'Stranica nije pronađena')) + ' · Maraton trener';
    const url = new URL(location.href);
    if (url.searchParams.get('panel') === 'profil') { location.replace('/prijava'); return; }
    void api<{ korisnicko_ime: string | null }>('/api/profil')
      .then(profile => {
        setName(profile.korisnicko_ime);
        if (!profile.korisnicko_ime && path !== '/' && path !== '/prijava') location.replace('/prijava');
      }).catch(error => setFailure(message(error)));
  }, [page]);
  const authPage = path === '/prijava';
  const publicPage = path === '/' || authPage;
  return <>
    <a className="skip" href="#sadrzaj">Pređi na sadržaj</a>
    <header className={publicPage ? 'public-header' : 'app-header'}><div className="shell top">
      <a href="/" className="brand" aria-label="Maraton trener, početna"><span className="brand-mark"><Activity size={24} aria-hidden="true" /></span> MARATON <strong>TRENER</strong></a>
      <nav aria-label="Glavna navigacija">{publicPage ? <>
        <a href="/#pregled">Kako radi</a><a href={name ? '/dashboard' : '/prijava'}>{name ? 'Dashboard' : 'Prijava'}</a>
      </> : pages.map(([href, label]) =>
        <a key={href} href={href} aria-current={href === path ? 'page' : undefined}>{label}</a>)}
        {!publicPage && <a id="account-link" href="/prijava"><UserRound size={17} aria-hidden="true" />{name || 'Nalog'}</a>}
      </nav>
    </div></header>
    <main id="sadrzaj" className="shell" tabIndex={-1}>
      {path === '/' && <Landing signedIn={Boolean(name)} />}
      {path === '/dashboard' && <Home name={name} openAccount={openAccount} />}
      {path === '/novi-plan' && <NewPlan openAccount={openAccount} />}
      {path === '/moj-plan' && <MyPlan openAccount={openAccount} />}
      {path === '/dokumenti' && <Suspense fallback={<p role="status">Učitavanje pregleda…</p>}><Documents /></Suspense>}
      {authPage && <Account initialMode={new URLSearchParams(location.search).get('mode') === 'registracija' ? 'registracija' : 'prijava'} name={name} failure={failure} />}
      {!page && !publicPage && <><h1>Stranica nije pronađena</h1><a href="/">Povratak na početnu</a></>}
    </main>
    <footer className="shell"><span>Maraton trener</span><span>5 km · 10 km · 21,1 km · 42,195 km</span></footer>
  </>;
}

createRoot(document.getElementById('root')!).render(<App />);
