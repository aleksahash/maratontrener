import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, LogOut } from 'lucide-react';
import { api, message } from '../api.js';

export type Profil = { korisnicko_ime: string | null; ime?: string; email?: string };

export function Ulaz({ profil, greska, ucitavanje, povratak }: {
  profil: Profil | null; greska: string; ucitavanje: boolean; povratak: string;
}) {
  const [registracija, setRegistracija] = useState(new URLSearchParams(location.search).get('mode') === 'registracija');
  const [prikazi, setPrikazi] = useState(false);
  const [stariNalog, setStariNalog] = useState(false);
  const [obrada, setObrada] = useState(false);
  const [poruka, setPoruka] = useState('');
  const [uspeh, setUspeh] = useState(false);

  async function posalji(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const podaci = Object.fromEntries(new FormData(event.currentTarget));
    if (registracija && podaci.lozinka !== podaci.potvrda) {
      setPoruka('Lozinke moraju da se podudaraju.');
      return;
    }
    setPoruka('');
    setObrada(true);
    try {
      const { potvrda: _potvrda, ...polja } = podaci;
      await api('/api/profil', 'POST', { ...polja, radnja: registracija ? 'registracija' : 'prijava' });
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

  return <section className="ulaz">
    <div className="ulaz-prica">
      <img src="/trka-staza.webp" alt="" />
      <p>Svaki korak se računa.</p>
    </div>
    <div className="ulaz-sadrzaj">
      <h1>{profil?.korisnicko_ime ? 'Moj nalog' : registracija ? 'Napravi nalog' : 'Prijavi se'}</h1>
      {(poruka || greska) && <p role="alert" className="greska">{poruka || greska}</p>}
      {ucitavanje ? <p role="status">Proveravamo nalog…</p> : profil?.korisnicko_ime ? <>
        <p>{profil.ime ?? profil.korisnicko_ime}</p>
        <a className="dugme" href="/dashboard">Otvori pregled <ArrowRight size={18} /></a>
        <button className="dugme-sporedno" disabled={obrada} onClick={odjava}><LogOut size={17} /> Odjavi se</button>
      </> : <>
        <div className="segmenti" aria-label="Pristup nalogu" role="group">
          {[false, true].map(opcija => <button key={String(opcija)} type="button" disabled={obrada}
            aria-pressed={registracija === opcija} onClick={() => {
              setRegistracija(opcija); setStariNalog(false); setPoruka(''); setPrikazi(false);
            }}>{opcija ? 'Registracija' : 'Prijava'}</button>)}
        </div>
        <form className="niz-polja" onSubmit={posalji} key={String(registracija) + String(stariNalog)} aria-busy={obrada}>
          {registracija && <label>Ime<input name="ime" autoComplete="name" required maxLength={60} /></label>}
          {stariNalog
            ? <label>Korisničko ime<input name="korisnicko_ime" autoComplete="username" required maxLength={32} /></label>
            : <label>Adresa e-pošte<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>}
          <label htmlFor="lozinka">Lozinka</label>
          <div className="lozinka-polje">
            <input id="lozinka" name="lozinka" type={prikazi ? 'text' : 'password'} autoComplete={registracija ? 'new-password' : 'current-password'}
              required minLength={registracija ? 12 : undefined} maxLength={128} />
            <button type="button" onClick={() => setPrikazi(!prikazi)} aria-label={prikazi ? 'Sakrij lozinku' : 'Prikaži lozinku'}>
              {prikazi ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
          {registracija && <><p className="sitno">Najmanje 12 znakova.</p><label>Potvrdi lozinku<input name="potvrda" type={prikazi ? 'text' : 'password'} autoComplete="new-password" required maxLength={128} /></label></>}
          <button className="dugme" disabled={obrada}>{obrada ? 'Sačekaj…' : registracija ? 'Napravi nalog' : 'Prijavi se'}<ArrowRight size={18} /></button>
          {uspeh && <p role="status">Uspešno. Otvaramo tvoj pregled…</p>}
        </form>
        {!registracija && <button className="tekst-dugme" disabled={obrada} onClick={() => { setStariNalog(!stariNalog); setPoruka(''); }}>{stariNalog ? 'Prijava e-poštom' : 'Prijava korisničkim imenom'}</button>}
      </>}
    </div>
  </section>;
}
