import { useState, type FormEvent } from 'react';
import { ArrowRight, Check, Eye, EyeOff, LogOut } from 'lucide-react';
import { api, message } from '../api.js';
import './ulaz.css';

export type Profil = {
  korisnicko_ime: string | null;
  ime?: string;
  email?: string;
};

export function Ulaz({
  profil,
  greska,
  ucitavanje,
  povratak,
}: {
  profil: Profil | null;
  greska: string;
  ucitavanje: boolean;
  povratak: string;
}) {
  const [registracija, setRegistracija] = useState(
    new URLSearchParams(location.search).get('mode') === 'registracija',
  );
  const [prikazi, setPrikazi] = useState(false);
  const [stariNalog, setStariNalog] = useState(false);
  const [obrada, setObrada] = useState(false);
  const [poruka, setPoruka] = useState('');
  const [uspeh, setUspeh] = useState(false);
  const [duzinaLozinke, setDuzinaLozinke] = useState(0);
  const [potvrdaGreska, setPotvrdaGreska] = useState(false);

  function prikaziGreskuPolja(event: FormEvent<HTMLFormElement>) {
    const polje = event.target;
    if (!(polje instanceof HTMLInputElement)) return;
    if (polje.validity.valueMissing)
      polje.setCustomValidity('Popuni ovo polje.');
    else if (polje.validity.typeMismatch)
      polje.setCustomValidity('Unesi ispravnu adresu e-pošte.');
    else if (polje.validity.tooShort)
      polje.setCustomValidity('Unesi najmanje 12 znakova.');
  }

  async function posalji(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const podaci = Object.fromEntries(new FormData(event.currentTarget));
    if (registracija && podaci.lozinka !== podaci.potvrda) {
      setPoruka('');
      setPotvrdaGreska(true);
      event.currentTarget
        .querySelector<HTMLInputElement>('[name=potvrda]')
        ?.focus();
      return;
    }
    setPoruka('');
    setObrada(true);
    try {
      const { potvrda: _potvrda, ...polja } = podaci;
      await api('/api/profil', 'POST', {
        ...polja,
        radnja: registracija ? 'registracija' : 'prijava',
      });
      setUspeh(true);
      location.assign(povratak);
    } catch (error) {
      setPoruka(message(error));
      setObrada(false);
    }
  }

  async function odjava() {
    setObrada(true);
    setPoruka('');
    try {
      await api('/api/profil', 'POST', { radnja: 'odjava' });
      location.assign('/');
    } catch (error) {
      setPoruka(message(error));
      setObrada(false);
    }
  }

  const naslov = ucitavanje
    ? 'Moj nalog'
    : profil?.korisnicko_ime
      ? 'Moj nalog'
      : registracija
        ? 'Napravi nalog'
        : 'Prijavi se';

  return (
    <section className="ulaz" aria-labelledby="ulaz-naslov">
      <div className="ulaz-prica" aria-hidden="true">
        <img src="/pred-start.webp" alt="" fetchPriority="high" />
        <div className="ulaz-prica-tekst">
          <div className="ulaz-startna-linija">
            <span />
            <span />
            <span />
          </div>
          <p>
            Spremi se
            <br />
            za start.
          </p>
        </div>
      </div>
      <div className="ulaz-sadrzaj">
        {!ucitavanje && !profil?.korisnicko_ime && (
          <div
            className="ulaz-izbor"
            data-registracija={registracija}
            aria-label="Pristup nalogu"
            role="group"
          >
            {[false, true].map((opcija) => (
              <button
                key={String(opcija)}
                type="button"
                disabled={obrada}
                aria-pressed={registracija === opcija}
                onClick={() => {
                  if (registracija === opcija) return;
                  setRegistracija(opcija);
                  setStariNalog(false);
                  setPoruka('');
                  setPrikazi(false);
                  setDuzinaLozinke(0);
                  setPotvrdaGreska(false);
                }}
              >
                {opcija ? 'Registracija' : 'Prijava'}
              </button>
            ))}
          </div>
        )}
        <div className="ulaz-zaglavlje">
          <h1 id="ulaz-naslov">{naslov}</h1>
          {!ucitavanje && !profil?.korisnicko_ime && (
            <p>
              {registracija
                ? 'Sačuvaj svoj plan i beleži treninge.'
                : 'Otvori svoj plan i nastavi sa treninzima.'}
            </p>
          )}
        </div>
        {(poruka || greska) && (
          <p role="alert" className="greska">
            {poruka || greska}
          </p>
        )}
        {ucitavanje ? (
          <p role="status">Proveravamo nalog…</p>
        ) : profil?.korisnicko_ime ? (
          <div className="ulaz-nalog">
            <p>{profil.ime ?? profil.korisnicko_ime}</p>
            <a className="dugme" href="/dashboard">
              Otvori pregled <ArrowRight size={18} />
            </a>
            <button
              className="dugme-sporedno"
              disabled={obrada}
              onClick={odjava}
            >
              <LogOut size={17} /> Odjavi se
            </button>
          </div>
        ) : (
          <>
            <form
              className="niz-polja ulaz-obrazac"
              onSubmit={posalji}
              onInvalid={prikaziGreskuPolja}
              onInput={(event) => {
                if (event.target instanceof HTMLInputElement)
                  event.target.setCustomValidity('');
              }}
              key={String(registracija) + String(stariNalog)}
              aria-busy={obrada}
            >
              {registracija && (
                <label>
                  Ime
                  <input
                    name="ime"
                    autoComplete="name"
                    required
                    maxLength={60}
                  />
                </label>
              )}
              {stariNalog ? (
                <label>
                  Korisničko ime
                  <input
                    name="korisnicko_ime"
                    autoComplete="username"
                    required
                    maxLength={32}
                  />
                </label>
              ) : (
                <label>
                  Adresa e-pošte
                  <input
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                  />
                </label>
              )}
              <div className="ulaz-lozinka">
                <label htmlFor="lozinka">Lozinka</label>
                <div className="lozinka-polje">
                  <input
                    id="lozinka"
                    name="lozinka"
                    type={prikazi ? 'text' : 'password'}
                    autoComplete={
                      registracija ? 'new-password' : 'current-password'
                    }
                    required
                    minLength={registracija ? 12 : undefined}
                    maxLength={128}
                    aria-describedby={registracija ? 'ulaz-pravilo' : undefined}
                    onChange={(event) => {
                      setDuzinaLozinke(event.currentTarget.value.length);
                      setPotvrdaGreska(false);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setPrikazi(!prikazi)}
                    aria-label={prikazi ? 'Sakrij lozinku' : 'Prikaži lozinku'}
                  >
                    {prikazi ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
                {registracija && (
                  <p
                    id="ulaz-pravilo"
                    className="ulaz-pravilo"
                    data-ispunjeno={duzinaLozinke >= 12}
                  >
                    {duzinaLozinke >= 12 ? (
                      <>
                        <Check size={15} aria-hidden="true" /> Uslov ispunjen
                      </>
                    ) : (
                      'Najmanje 12 znakova.'
                    )}
                  </p>
                )}
              </div>
              {registracija && (
                <div>
                  <label htmlFor="ulaz-potvrda">Potvrdi lozinku</label>
                  <input
                    id="ulaz-potvrda"
                    name="potvrda"
                    type={prikazi ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    maxLength={128}
                    aria-invalid={potvrdaGreska || undefined}
                    aria-describedby={
                      potvrdaGreska ? 'ulaz-potvrda-greska' : undefined
                    }
                    onChange={() => setPotvrdaGreska(false)}
                  />
                  {potvrdaGreska && (
                    <p
                      id="ulaz-potvrda-greska"
                      className="ulaz-greska-polja"
                      role="alert"
                    >
                      Lozinke moraju da se podudaraju.
                    </p>
                  )}
                </div>
              )}
              <button className="dugme" disabled={obrada}>
                {obrada
                  ? 'Sačekaj…'
                  : registracija
                    ? 'Napravi nalog'
                    : 'Prijavi se'}
                <ArrowRight size={19} />
              </button>
              {uspeh && <p role="status">Uspešno. Otvaramo tvoj pregled…</p>}
            </form>
            {!registracija && (
              <button
                className="tekst-dugme"
                disabled={obrada}
                onClick={() => {
                  setStariNalog(!stariNalog);
                  setPoruka('');
                }}
              >
                {stariNalog ? 'Prijava e-poštom' : 'Prijava korisničkim imenom'}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
