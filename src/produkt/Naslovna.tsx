import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  ClipboardCheck,
  Flag,
  Gauge,
  Pause,
  Play,
  Plus,
} from 'lucide-react';
import { RACES } from '../../shared/logic.js';
import {
  sekundeIzVremena,
  vremeIzSekundi,
} from '../../shared/trkacki-alati.js';

const dani = ['Pon', 'Uto', 'Sre', 'Čet', 'Pet', 'Sub', 'Ned'];
const demo = [
  {
    naslov: 'Nedeljni plan',
    opis: 'Tri kraća treninga i duga deonica u subotu.',
  },
  { naslov: 'Napredak', opis: 'Pretrčani kilometri u četiri nedelje.' },
  { naslov: 'Tempo', opis: 'Tempo na poslednja tri lagana treninga.' },
  { naslov: 'Evidencija', opis: 'Uporedi plan i rezultat posle treninga.' },
  { naslov: 'Dan trke', opis: 'Pregled cilja i obaveza pred start.' },
];
const nedeljniKilometri = [6, 0, 8, 0, 5, 14, 0];

function PrimerPrikaza({ izbor }: { izbor: number }) {
  switch (izbor) {
    case 0:
      return (
        <div className="stupci" aria-label="Raspored po danima, u kilometrima">
          {nedeljniKilometri.map((vrednost, i) => (
            <div key={dani[i]}>
              <span>{vrednost}</span>
              <i style={{ height: Math.max(2, (vrednost / 14) * 104) }} />
              <small>{dani[i]}</small>
            </div>
          ))}
        </div>
      );
    case 1:
      return (
        <ol className="demo-napredak">
          {[22, 25, 28, 33].map((vrednost, i) => (
            <li key={vrednost}>
              <span>Ned. {i + 1}</span>
              <i style={{ width: (vrednost / 33) * 100 + '%' }} />
              <strong>{vrednost} km</strong>
            </li>
          ))}
        </ol>
      );
    case 2:
      return (
        <table className="demo-tempo">
          <thead>
            <tr>
              <th>Trening</th>
              <th>Distanca</th>
              <th>Min/km</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Ponedeljak</th>
              <td>6 km</td>
              <td>6:06</td>
            </tr>
            <tr>
              <th scope="row">Sreda</th>
              <td>8 km</td>
              <td>5:59</td>
            </tr>
            <tr>
              <th scope="row">Petak</th>
              <td>5 km</td>
              <td>5:52</td>
            </tr>
          </tbody>
        </table>
      );
    case 3:
      return (
        <div className="demo-rezultat">
          <p>
            <ClipboardCheck size={20} aria-hidden="true" /> Subota · Dugo
            trčanje
          </p>
          <dl>
            <div>
              <dt>Planirano</dt>
              <dd>14 km</dd>
            </div>
            <div>
              <dt>Pretrčano</dt>
              <dd>13,4 km</dd>
            </div>
          </dl>
          <small>Napor 6/10 · Evidentirano</small>
        </div>
      );
    default:
      return (
        <div className="demo-trka">
          <Flag size={22} aria-hidden="true" />
          <div>
            <strong>42,195 km</strong>
            <span>Maraton · za 14 dana</span>
          </div>
          <ul>
            <li>Preuzmi startni broj</li>
            <li>Pripremi isprobanu opremu</li>
          </ul>
        </div>
      );
  }
}

const koraci = [
  {
    naslov: 'Izaberi cilj',
    opis: 'Izaberi distancu i datum trke.',
    ikona: Flag,
  },
  {
    naslov: 'Dobij raspored',
    opis: 'Uskladi treninge sa slobodnim danima.',
    ikona: CalendarDays,
  },
  {
    naslov: 'Prati napredak',
    opis: 'Upiši rezultat i proveri oporavak.',
    ikona: ClipboardCheck,
  },
];

const probneTrke = [
  {
    km: 5,
    vreme: '30:00',
    opis: 'Za prvu trku ili pokušaj da popraviš vreme na kraćoj distanci.',
  },
  {
    km: 10,
    vreme: '50:00',
    opis: 'Poveži redovno trčanje i duže deonice u pripremu za 10 km.',
  },
  {
    km: 21.0975,
    vreme: '2:00:00',
    opis:
      'U planu ostavi prostor za duža trčanja i isprobaj unos tečnosti i energije pre trke.',
  },
  {
    km: 42.195,
    vreme: '4:00:00',
    opis: 'Od prvih nedelja do smanjenja obima pred start maratona.',
  },
];

const pitanja = [
  [
    'Da li mi je potreban nalog?',
    'Kalkulator tempa, međuvremena i plana unosa tečnosti i energije možeš da isprobaš bez naloga. Za čuvanje plana, rezultata i oporavka potrebna je prijava.',
  ],
  [
    'Da li mogu da počnem ako sam početnik?',
    'Pri izradi plana izaberi početni nivo. Planer će proveriti trenutnu formu i vreme do trke, pa ti po potrebi predložiti kasniji datum ili kraću distancu.',
  ],
  [
    'Šta ako propustim trening?',
    'Označi ga kao propušten u rasporedu. Planer neće pokušati da nadoknadi kilometražu. Ako ti treba odmor, sledeći planirani trening možeš da zameniš danom odmora uz potvrdu.',
  ],
  [
    'Mogu li da promenim datum trke ili dane za trening?',
    'Možeš. U planu treninga otvori „Prilagodi plan“. Budući raspored se preračunava, a upisani rezultati i propušteni treninzi ostaju u evidenciji.',
  ],
  [
    'Kako se računa opterećenje?',
    'Za završene treninge sa upisanim trajanjem i subjektivnom ocenom napora množe se minuti i ocena. U dnevniku možeš da uporediš zbir za poslednjih sedam dana sa prethodnih sedam.',
  ],
] as const;

function IzborDistance({ prijavljen }: { prijavljen: boolean }) {
  const [indeks, setIndeks] = useState(1);
  const [vreme, setVreme] = useState(probneTrke[1].vreme);
  const trka = probneTrke[indeks];
  const pravila = RACES[trka.km];
  const sekunde = sekundeIzVremena(vreme);
  const upit = new URLSearchParams({ trka: String(trka.km) });
  const putanjaPlana = '/novi-plan?' + upit;
  if (sekunde !== null) upit.set('vreme', vreme.trim());
  const tempoVeza = '/tempo?' + upit;
  const planVeza = prijavljen
    ? putanjaPlana
    : '/prijava?' +
      new URLSearchParams({ mode: 'registracija', povratak: putanjaPlana });

  return (
    <section
      id="distance"
      className="naslovne-distance"
      aria-labelledby="distance-naslov"
      tabIndex={-1}
    >
      <div className="omotac">
        <div className="distance-zaglavlje">
          <h2 id="distance-naslov">Pronađi svoju distancu.</h2>
          <p>
            Izaberi trku i proveri koji ti je prosečan tempo potreban za ciljno
            vreme.
          </p>
        </div>
        <div
          className="trka-opcije"
          role="group"
          aria-label="Izbor distance za pripremu"
        >
          {probneTrke.map((opcija, i) => (
            <button
              key={opcija.km}
              type="button"
              aria-pressed={indeks === i}
              onClick={() => {
                setIndeks(i);
                setVreme(opcija.vreme);
              }}
            >
              <span>
                {opcija.km.toLocaleString('sr-Latn-RS', {
                  maximumFractionDigits: 1,
                })}{' '}
                <small>km</small>
              </span>
              <span>
                {opcija.km <= 10 ? 'Drumska trka' : RACES[opcija.km].label}
              </span>
            </button>
          ))}
        </div>
        <div className="distance-rad">
          <div key={trka.km} className="distance-cilj">
            <Flag size={25} aria-hidden="true" />
            <h3>{pravila.label}</h3>
            <p>{trka.opis}</p>
            <small>
              Za početni nivo, plan traži najmanje {pravila.weeks[0]} nedelja i{' '}
              {pravila.days} dana treninga nedeljno.
            </small>
            <a className="dugme" href={planVeza}>
              Plan za ovu distancu <ArrowRight size={18} aria-hidden="true" />
            </a>
          </div>
          <div className="brzi-tempo">
            <Gauge size={23} aria-hidden="true" />
            <h3>Brza procena tempa</h3>
            <div className="brzi-tempo-red">
              <label htmlFor="brzo-vreme">
                Ciljno vreme
                <input
                  id="brzo-vreme"
                  value={vreme}
                  aria-describedby="brzo-vreme-pomoc"
                  onChange={(event) => setVreme(event.target.value)}
                />
              </label>
              <output htmlFor="brzo-vreme" aria-live="polite">
                {sekunde === null ? '—' : vremeIzSekundi(sekunde / trka.km)}{' '}
                <small>min/km</small>
              </output>
            </div>
            <p id="brzo-vreme-pomoc" className="sitno">
              {sekunde === null
                ? 'Unesi, na primer, 50:00 ili 2:00:00.'
                : 'Format je mm:ss ili hh:mm:ss.'}
            </p>
            <a className="tekst-veza" href={tempoVeza}>
              {sekunde === null
                ? 'Otvori kalkulator tempa'
                : 'Pogledaj sva međuvremena'}{' '}
              <ArrowRight size={17} aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function CestaPitanja() {
  return (
    <section
      id="pitanja"
      className="naslovna-pitanja omotac"
      aria-labelledby="pitanja-naslov"
      tabIndex={-1}
    >
      <div className="pitanja-uvod">
        <h2 id="pitanja-naslov">Česta pitanja.</h2>
        <p>O planu, oporavku i tome šta možeš da koristiš pre prijave.</p>
      </div>
      <div className="pitanja-spisak">
        {pitanja.map(([pitanje, odgovor]) => (
          <details key={pitanje}>
            <summary>
              {pitanje}
              <Plus size={21} aria-hidden="true" />
            </summary>
            <div>
              <p>{odgovor}</p>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

export function Naslovna({ prijavljen }: { prijavljen: boolean }) {
  const [izbor, setIzbor] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const rucniIzbor = useRef<boolean | null>(null);
  const [snimakSePusta, setSnimakSePusta] = useState(false);
  const primer = demo[izbor];
  const akcija = prijavljen ? '/novi-plan' : '/prijava?mode=registracija';

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const motionPreference = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    );
    let videoIsVisible = false;
    const syncPlayback = () => {
      if (
        videoIsVisible &&
        document.visibilityState === 'visible' &&
        (rucniIzbor.current ?? !motionPreference.matches)
      ) {
        if (video.paused) {
          void video.play().catch((error: unknown) => {
            console.error('Automatsko puštanje videa nije uspelo.', error);
          });
        }
      } else if (!video.paused) {
        video.pause();
      }
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        videoIsVisible = entry.isIntersecting;
        syncPlayback();
      },
      { threshold: 0.25 },
    );
    const handleVisibilityChange = () => syncPlayback();
    const handleMotionPreferenceChange = () => syncPlayback();

    document.addEventListener('visibilitychange', handleVisibilityChange);
    motionPreference.addEventListener('change', handleMotionPreferenceChange);
    observer.observe(video);

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      motionPreference.removeEventListener(
        'change',
        handleMotionPreferenceChange,
      );
      video.pause();
    };
  }, []);

  return (
    <>
      <section className="naslovni-uvod" aria-labelledby="slogan">
        <div className="naslovni-tekst">
          <h1 id="slogan">
            Od prvog
            <br />
            koraka do <em>cilja.</em>
          </h1>
          <p>
            Priprema za trku po tvom rasporedu. Planiraj treninge, beleži
            kilometre i pronađi tempo koji možeš da održiš.
          </p>
          <div className="red-akcija">
            <a className="dugme" href={akcija}>
              Napravi plan <ArrowRight size={20} />
            </a>
            <a className="tekst-veza" href="#prikaz">
              Pogledaj kako radi <ArrowDownRight size={18} />
            </a>
          </div>
          <a className="naslovna-distanca-link" href="#distance">
            Planovi od 5 km do maratona{' '}
            <ArrowDownRight size={17} aria-hidden="true" />
          </a>
        </div>
        <figure className="naslovna-slika">
          <img
            src="/trka-staza.webp"
            fetchPriority="high"
            alt="Trkač trenira na atletskoj stazi"
          />
          <figcaption>
            <Activity size={24} aria-hidden="true" />
            <span>
              Primer cilja · 10 km
              <strong>
                50:00 <small>pri 5:00 min/km</small>
              </strong>
            </span>
          </figcaption>
        </figure>
      </section>
      <IzborDistance prijavljen={prijavljen} />
      <section id="prikaz" className="naslovni-prikaz omotac" tabIndex={-1}>
        <div className="prikaz-naslov">
          <h2>
            Tvoja priprema
            <br />
            na jednom mestu.
          </h2>
          <p>Zaviri u raspored, napredak i pripremu za dan trke.</p>
        </div>
        <div className="demo">
          <div className="demo-izbor" role="group" aria-label="Primeri prikaza">
            {demo.map((tab, index) => (
              <button
                key={tab.naslov}
                type="button"
                aria-pressed={izbor === index}
                onClick={() => setIzbor(index)}
              >
                {tab.naslov}
                <ArrowRight size={18} aria-hidden="true" />
              </button>
            ))}
          </div>
          <div className="demo-sadrzaj" key={izbor} aria-live="polite">
            <div>
              <h3>{primer.naslov}</h3>
              <p>
                {primer.opis} <span>Primer prikaza</span>
              </p>
            </div>
            <PrimerPrikaza izbor={izbor} />
          </div>
        </div>
      </section>
      <section
        className="naslovni-koraci omotac"
        id="koraci"
        aria-labelledby="kako"
        tabIndex={-1}
      >
        <h2 id="kako">Kako izgleda priprema?</h2>
        <ol className="tok-pripreme">
          {koraci.map(({ naslov, opis, ikona: Ikona }, i) => (
            <li key={naslov}>
              <span className="tok-broj">0{i + 1}</span>
              <span className="tok-oznaka">
                <Ikona aria-hidden="true" size={26} />
              </span>
              <h3>{naslov}</h3>
              <p>{opis}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="naslovni-alati omotac">
        <div>
          <ChartNoAxesColumnIncreasing size={34} aria-hidden="true" />
          <h2>Isplaniraj svoj tempo.</h2>
          <p>
            Izračunaj prolazna vremena i isplaniraj unos tečnosti i energije na
            dugom treningu ili trci.
          </p>
          <a className="dugme-sporedno" href="/tempo">
            Otvori alate <ArrowRight size={18} />
          </a>
        </div>
        <div className="korak-plejer">
          <video
            ref={videoRef}
            className="korak-film"
            muted
            loop
            playsInline
            preload="none"
            poster="/trka-staza.webp"
            aria-label="Od plana do cilja, prikaz nedelje treninga"
            onPlay={() => setSnimakSePusta(true)}
            onPause={() => setSnimakSePusta(false)}
            onError={() => setSnimakSePusta(false)}
          >
            <source src="/korak.webm" type="video/webm" />
            <source src="/korak.mp4" type="video/mp4" />
          </video>
          <button
            className="dugme-sporedno korak-komanda"
            type="button"
            onClick={() => {
              const video = videoRef.current;
              if (!video) return;
              rucniIzbor.current = video.paused;
              if (video.paused) {
                void video.play().catch(() => setSnimakSePusta(false));
              } else {
                video.pause();
              }
            }}
          >
            {snimakSePusta ? (
              <Pause size={16} aria-hidden="true" />
            ) : (
              <Play size={16} aria-hidden="true" />
            )}
            {snimakSePusta ? 'Pauziraj snimak' : 'Pusti snimak'}
          </button>
        </div>
      </section>
      <CestaPitanja />
      <section className="naslovni-zavrsetak">
        <div className="omotac">
          <h2>Koja je tvoja sledeća trka?</h2>
          <a className="dugme" href={akcija}>
            Napravi plan <ArrowRight size={20} />
          </a>
        </div>
      </section>
    </>
  );
}
