import {
  Suspense,
  lazy,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  CalendarRange,
  CloudSun,
  Flag,
  Gauge,
  House,
  ListChecks,
  Moon,
  Plus,
  Sun,
  UserRound,
} from 'lucide-react';
import { api, message } from './api.js';
import { PUTANJE } from '../shared/putanje.js';
import { Naslovna } from './produkt/Naslovna.js';
import { Ulaz, type Profil } from './produkt/Ulaz.js';
import './fonts.css';
import './produkt/izgled.css';
import './produkt/javni-deo.css';
import './produkt/tema.css';

type Tema = 'svetla' | 'tamna';
const kljucTeme = 'maraton-tema';
function sacuvanaTema(): Tema | null {
  try {
    const vrednost = localStorage.getItem(kljucTeme);
    return vrednost === 'svetla' || vrednost === 'tamna' ? vrednost : null;
  } catch {
    return null;
  }
}
const sistemskaTema = () =>
  window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'tamna'
    : 'svetla';
document.documentElement.dataset.tema = sacuvanaTema() ?? sistemskaTema();

function PrekidacTeme({ tema, promeni }: { tema: Tema; promeni: () => void }) {
  const naziv = tema === 'tamna' ? 'Uključi svetlu temu' : 'Uključi tamnu temu';
  return (
    <button
      className="tema-dugme"
      type="button"
      onClick={promeni}
      aria-label={naziv}
      title={naziv}
    >
      {tema === 'tamna' ? (
        <Sun size={19} aria-hidden="true" />
      ) : (
        <Moon size={19} aria-hidden="true" />
      )}
      <span>{naziv}</span>
    </button>
  );
}

const Pregled = lazy(() =>
  import('./produkt/Pregled.js').then((modul) => ({ default: modul.Pregled })),
);
const Dnevnik = lazy(() =>
  import('./produkt/Dnevnik.js').then((modul) => ({ default: modul.Dnevnik })),
);
const DanTrke = lazy(() =>
  import('./produkt/DanTrke.js').then((modul) => ({ default: modul.DanTrke })),
);
const Raspored = lazy(() =>
  import('./produkt/Raspored.js').then((modul) => ({
    default: modul.Raspored,
  })),
);
const NoviPlan = lazy(() =>
  import('./produkt/NoviPlan.js').then((modul) => ({
    default: modul.NoviPlan,
  })),
);
const Alati = lazy(() =>
  import('./produkt/Alati.js').then((modul) => ({ default: modul.Alati })),
);
const Vreme = lazy(() =>
  import('./produkt/Vreme.js').then((modul) => ({ default: modul.Vreme })),
);

const radne = [
  [PUTANJE.pregled, 'Pregled', House],
  [PUTANJE.plan, 'Plan treninga', CalendarRange],
  [PUTANJE.dnevnik, 'Dnevnik', ListChecks],
  [PUTANJE.danTrke, 'Dan trke', Flag],
  [PUTANJE.vreme, 'Vreme za trčanje', CloudSun],
  [PUTANJE.alati, 'Alati', Gauge],
] as const;
const javne = [
  [PUTANJE.pocetna, 'Početna'],
  [PUTANJE.alati, 'Alati'],
  [PUTANJE.prijava, 'Prijava'],
] as const;
const putanja =
  location.pathname === PUTANJE.stariPregled
    ? PUTANJE.pregled
    : location.pathname.replace(/\/$/u, '') || PUTANJE.pocetna;
const zasticena =
  radne.some(([url]) => url === putanja && url !== PUTANJE.alati) ||
  putanja === PUTANJE.noviPlan;
const oznaka = [...radne, ...javne, [PUTANJE.noviPlan, 'Novi plan']].find(
  ([url]) => url === putanja,
)?.[1];
const prijava = (url: string) =>
  PUTANJE.prijava + '?' + new URLSearchParams({ povratak: url });

function odrediste() {
  const url = new URLSearchParams(location.search).get('povratak');
  if (!url) return PUTANJE.pregled;
  try {
    const cilj = new URL(url, location.origin);
    if (
      cilj.origin === location.origin &&
      (radne.some(([radna]) => radna === cilj.pathname) ||
        cilj.pathname === PUTANJE.noviPlan)
    ) {
      return cilj.pathname + cilj.search;
    }
  } catch {
    /* Neispravna povratna adresa vodi na pregled. */
  }
  return PUTANJE.pregled;
}

function Znak() {
  return (
    <a className="znak" href="/" aria-label="Maratontrener, početna">
      <span>
        <Activity size={21} aria-hidden="true" />
      </span>
      Maratontrener
    </a>
  );
}

const javneVeze = [
  ['/#distance', 'Izaberi distancu'],
  ['/#prikaz', 'Pogledaj aplikaciju'],
  ['/#koraci', 'Kako izgleda priprema'],
  ['/tempo', 'Alati za trkače'],
  ['/#pitanja', 'Česta pitanja'],
] as const;

function GlavnaTraka({
  prijavljen,
  tema,
  promeniTemu,
}: {
  prijavljen: boolean;
  tema: Tema;
  promeniTemu: () => void;
}) {
  const [otvoren, setOtvoren] = useState(false);
  const navigacija = useRef<HTMLElement>(null);
  const dugme = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!otvoren) return;
    const zatvoriIzvan = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !navigacija.current?.contains(event.target)
      )
        setOtvoren(false);
    };
    const zatvoriTastaturom = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOtvoren(false);
      dugme.current?.focus();
    };
    document.addEventListener('pointerdown', zatvoriIzvan);
    document.addEventListener('keydown', zatvoriTastaturom);
    return () => {
      document.removeEventListener('pointerdown', zatvoriIzvan);
      document.removeEventListener('keydown', zatvoriTastaturom);
    };
  }, [otvoren]);

  return (
    <header className="javna-traka nova-javna-traka">
      <div className="omotac">
        <Znak />
        <nav
          className="javne-kontrole"
          aria-label="Glavna navigacija"
          ref={navigacija}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget))
              setOtvoren(false);
          }}
        >
          <a
            className="javna-prijava"
            href={prijavljen ? '/dashboard' : '/prijava'}
          >
            {prijavljen ? 'Moj pregled' : 'Prijava'}
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <PrekidacTeme tema={tema} promeni={promeniTemu} />
          <button
            ref={dugme}
            className="javni-meni-dugme"
            type="button"
            aria-expanded={otvoren}
            aria-controls="javni-meni"
            onClick={() => setOtvoren(!otvoren)}
          >
            <span className="meni-crte" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span>Meni</span>
          </button>
          <ul id="javni-meni" className="javni-meni" hidden={!otvoren}>
            {javneVeze.map(([url, naziv]) => (
              <li key={url}>
                <a href={url} onClick={() => setOtvoren(false)}>
                  {naziv}
                  <ArrowRight size={18} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}

function Podnozje({ prijavljen }: { prijavljen: boolean }) {
  return (
    <footer className="javno-podnozje novo-podnozje">
      <div className="omotac">
        <div>
          <Znak />
          <p>Planiranje trke, evidencija treninga i alati za trkače.</p>
        </div>
        <nav aria-label="Dno stranice">
          <div>
            <p>Priprema</p>
            <a href="/#distance">Rastojanja</a>
            <a href="/#koraci">Kako radi</a>
            <a href="/#pitanja">Česta pitanja</a>
          </div>
          <div>
            <p>Aplikacija</p>
            <a href="/tempo">Alati za trkače</a>
            <a href={prijavljen ? '/dashboard' : '/prijava'}>Moj nalog</a>
          </div>
        </nav>
      </div>
    </footer>
  );
}

function App() {
  const radnaNavigacija = useRef<HTMLElement>(null);
  const [izborTeme, postaviIzborTeme] = useState<Tema | null>(sacuvanaTema);
  const [temaSistema, postaviTemuSistema] = useState<Tema>(sistemskaTema);
  const tema = izborTeme ?? temaSistema;
  useEffect(() => {
    document.documentElement.dataset.tema = tema;
  }, [tema]);
  useEffect(() => {
    const mediji = window.matchMedia('(prefers-color-scheme: dark)');
    const promena = () =>
      postaviTemuSistema(mediji.matches ? 'tamna' : 'svetla');
    mediji.addEventListener('change', promena);
    return () => mediji.removeEventListener('change', promena);
  }, []);
  function promeniTemu() {
    const sledeca = tema === 'tamna' ? 'svetla' : 'tamna';
    postaviIzborTeme(sledeca);
    try {
      localStorage.setItem(kljucTeme, sledeca);
    } catch {
      /* Izbor važi dok je stranica otvorena. */
    }
  }
  const [stanje, setStanje] = useState<{
    profil: Profil | null;
    greska: string;
    ucitavanje: boolean;
  }>({
    profil: null,
    greska: '',
    ucitavanje: true,
  });
  const [pokusaj, setPokusaj] = useState(0);
  useEffect(() => {
    document.title = (oznaka ?? 'Stranica nije pronađena') + ' · Maratontrener';
    let aktivan = true;
    void api<Profil>('/api/profil')
      .then((profil) => {
        if (!aktivan) return;
        if (zasticena && !profil.korisnicko_ime) {
          location.replace(prijava(putanja + location.search));
          return;
        }
        setStanje({ profil, greska: '', ucitavanje: false });
      })
      .catch((error) => {
        if (aktivan)
          setStanje({
            profil: null,
            greska: message(error),
            ucitavanje: false,
          });
      });
    return () => {
      aktivan = false;
    };
  }, [pokusaj]);

  const prijavljen = Boolean(stanje.profil?.korisnicko_ime);
  const radniDeo = zasticena || (putanja === PUTANJE.alati && prijavljen);
  useEffect(() => {
    const navigacija = radnaNavigacija.current;
    if (!radniDeo || !navigacija || window.innerWidth > 800) return;
    const aktivna = navigacija.querySelector<HTMLElement>(
      '[aria-current="page"]',
    );
    if (aktivna)
      navigacija.scrollLeft =
        aktivna.offsetLeft -
        navigacija.offsetLeft -
        (navigacija.clientWidth - aktivna.clientWidth) / 2;
  }, [radniDeo]);
  let sadrzaj: ReactNode;
  if (zasticena && !prijavljen) {
    sadrzaj = stanje.greska ? (
      <div role="alert" className="prazno">
        <p>{stanje.greska}</p>
        <button
          className="dugme"
          onClick={() => {
            setStanje({ profil: null, greska: '', ucitavanje: true });
            setPokusaj(pokusaj + 1);
          }}
        >
          Pokušaj ponovo
        </button>
      </div>
    ) : (
      <p role="status">Proveravamo nalog…</p>
    );
  } else {
    switch (putanja) {
      case PUTANJE.pocetna:
        sadrzaj = <Naslovna prijavljen={prijavljen} />;
        break;
      case PUTANJE.prijava:
        sadrzaj = <Ulaz {...stanje} povratak={odrediste()} />;
        break;
      case PUTANJE.pregled:
        sadrzaj = (
          <Pregled
            ime={stanje.profil?.ime ?? stanje.profil?.korisnicko_ime ?? ''}
          />
        );
        break;
      case PUTANJE.plan:
        sadrzaj = <Raspored />;
        break;
      case PUTANJE.noviPlan:
        sadrzaj = <NoviPlan />;
        break;
      case PUTANJE.dnevnik:
        sadrzaj = <Dnevnik />;
        break;
      case PUTANJE.danTrke:
        sadrzaj = <DanTrke />;
        break;
      case PUTANJE.vreme:
        sadrzaj = <Vreme />;
        break;
      case PUTANJE.alati:
        sadrzaj = stanje.ucitavanje ? (
          <p role="status">Učitavamo trkačke alate…</p>
        ) : (
          <Alati prijavljen={prijavljen} />
        );
        break;
      default:
        sadrzaj = (
          <section className="omotac prazno">
            <h1>Stranica nije pronađena</h1>
            <a className="dugme" href="/">
              Vrati se na početnu
            </a>
          </section>
        );
    }
  }
  const glavno = (
    <main
      id="sadrzaj"
      tabIndex={-1}
      className={
        radniDeo
          ? 'radni-sadrzaj'
          : putanja === PUTANJE.alati
            ? 'omotac javni-alati'
            : undefined
      }
    >
      <Suspense fallback={<p role="status">Učitavamo stranicu…</p>}>
        {sadrzaj}
      </Suspense>
    </main>
  );

  return (
    <>
      <a className="preskoci" href="#sadrzaj">
        Pređi na sadržaj
      </a>
      {radniDeo ? (
        <div className="radni-okvir">
          <aside className="radna-traka">
            <Znak />
            <nav ref={radnaNavigacija} aria-label="Glavna navigacija">
              {radne.map(([url, naziv, Ikona]) => (
                <a
                  key={url}
                  href={url}
                  aria-current={url === putanja ? 'page' : undefined}
                >
                  <Ikona size={20} aria-hidden="true" />
                  {naziv}
                </a>
              ))}
            </nav>
            <a className="dugme novi-precica" href="/novi-plan">
              <Plus size={19} /> Novi plan
            </a>
            <PrekidacTeme tema={tema} promeni={promeniTemu} />
            <a className="nalog-precica" href="/prijava" aria-label="Moj nalog">
              <UserRound size={20} aria-hidden="true" /> Moj nalog
            </a>
          </aside>
          {glavno}
        </div>
      ) : (
        <>
          <GlavnaTraka
            prijavljen={prijavljen}
            tema={tema}
            promeniTemu={promeniTemu}
          />
          {glavno}
          <Podnozje prijavljen={prijavljen} />
        </>
      )}
    </>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
