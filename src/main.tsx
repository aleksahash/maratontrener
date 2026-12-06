import { Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Footprints, UserRound } from 'lucide-react';
import { Account } from './Account.js';
import { Dashboard } from './Dashboard.js';
import { Landing } from './Landing.js';
import { MyPlan } from './MyPlan.js';
import { NewPlan } from './NewPlan.js';
import { Pace } from './Pace.js';
import { api, message } from './api.js';
import './style.css';

const Documents = lazy(() => import('./Documents.js'));
const privatePages = [
  ['/dashboard', 'Pregled'], ['/moj-plan', 'Moj plan'], ['/novi-plan', 'Novi plan'], ['/dokumenti', 'Dokumenti'],
] as const;
const publicPages = [
  ['/', 'Početna'], ['/tempo', 'Kalkulator tempa'], ['/prijava', 'Prijava'],
] as const;

function loginLink(destination: string) {
  return '/prijava?' + new URLSearchParams({ povratak: destination });
}

function accountDestination(search: URLSearchParams) {
  try {
    const target = new URL(search.get('povratak') ?? '/dashboard', location.origin);
    if (target.origin === location.origin && privatePages.some(([path]) => path === target.pathname)) {
      return target.pathname + target.search;
    }
  } catch { /* Use the default destination when a link is malformed. */ }
  return '/dashboard';
}

function App() {
  const path = location.pathname === '/pregled' ? '/dashboard' : location.pathname;
  const search = new URLSearchParams(location.search);
  const privatePage = privatePages.find(([href]) => href === path);
  const page = privatePage ?? publicPages.find(([href]) => href === path);
  const authPage = path === '/prijava';
  const [name, setName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState('');

  useEffect(() => {
    document.title = `${page?.[1] ?? 'Stranica nije pronađena'} · Maraton trener`;
    if (new URLSearchParams(location.search).get('panel') === 'profil') {
      location.replace('/prijava');
      return;
    }
    void api<{ korisnicko_ime: string | null }>('/api/profil').then(profile => {
      if (!profile.korisnicko_ime && privatePage) {
        location.replace(loginLink(path + location.search));
        return;
      }
      setName(profile.korisnicko_ime);
      setLoading(false);
    }).catch(error => {
      setFailure(message(error));
      setLoading(false);
    });
  }, [page, path, privatePage]);

  const openAccount = () => location.assign(loginLink(path + location.search));
  const navigation = privatePage ? [...privatePages, publicPages[1]] : [publicPages[0], publicPages[1]];
  const accountHref = privatePage ? loginLink(path + location.search) : name ? '/dashboard' : '/prijava';

  return <>
    <a className="skip" href="#sadrzaj">Pređi na sadržaj</a>
    <header className="site-header"><div className="shell top">
      <a href="/" className="brand" aria-label="Maraton trener, početna"><span className="brand-mark"><Footprints size={29} aria-hidden="true" /></span><span>Maraton <strong>trener</strong></span></a>
      <nav aria-label="Glavna navigacija">
        {navigation.map(([href, label]) => <a key={href} href={href} aria-current={href === path ? 'page' : undefined}>{label}</a>)}
        <a id="account-link" href={accountHref} aria-current={authPage && !name ? 'page' : undefined}>
          <UserRound size={17} aria-hidden="true" />{privatePage ? name || 'Nalog' : name ? 'Pregled' : 'Prijava'}
        </a>
      </nav>
    </div></header>
    <main id="sadrzaj" className="shell" tabIndex={-1}>
      {privatePage && !name && <p role="status">{loading ? 'Provera naloga…' : failure}</p>}
      {path === '/' && <Landing signedIn={Boolean(name)} />}
      {path === '/tempo' && <Pace />}
      {path === '/dashboard' && name && <Dashboard name={name} />}
      {path === '/novi-plan' && name && <NewPlan openAccount={openAccount} />}
      {path === '/moj-plan' && name && <MyPlan openAccount={openAccount} />}
      {path === '/dokumenti' && name && <Suspense fallback={<p role="status">Učitavanje pregleda…</p>}><Documents /></Suspense>}
      {authPage && <Account loading={loading} initialMode={search.get('mode') === 'registracija' ? 'registracija' : 'prijava'} name={name} failure={failure} returnTo={accountDestination(search)} />}
      {!page && <><h1>Stranica nije pronađena</h1><a href="/">Povratak na početnu</a></>}
    </main>
    <footer className="site-footer shell"><span>Maraton trener</span><span>5 km · 10 km · 21,1 km · 42,195 km</span></footer>
  </>;
}

createRoot(document.getElementById('root')!).render(<App />);
