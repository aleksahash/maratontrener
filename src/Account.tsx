import { useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, LogOut } from 'lucide-react';
import { api, message } from './api.js';

type Mode = 'prijava' | 'registracija';

export function Account({ initialMode, name, failure }: { initialMode: Mode; name: string | null; failure: string }) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      await api('/api/profil', 'POST', {
        ...Object.fromEntries(new FormData(event.currentTarget)), radnja: mode,
      });
      location.assign('/dashboard');
    } catch (failure) {
      setError(message(failure));
      setPending(false);
    }
  }

  async function logout() {
    setError('');
    setPending(true);
    try {
      await api('/api/profil', 'POST', { radnja: 'odjava' });
      location.assign('/');
    } catch (failure) {
      setError(message(failure));
      setPending(false);
    }
  }

  return <div className="auth-page">
    <section className="auth-story" aria-label="O aplikaciji">
      <a href="/" className="auth-back">← Nazad na početnu</a>
      <div>
        <h1>Svaki cilj počinje <span>prvim korakom.</span></h1>
        <p>Sačuvaj svoj plan, prati treninge i nastavi tačno tamo gde si stao.</p>
      </div>
      <div className="auth-distances">5 km <span>10 km</span> <span>21,1 km</span> <span>42,195 km</span></div>
    </section>
    <section className="auth-main" aria-labelledby="auth-title">
      {name ? <div className="auth-form">
        <h2 id="auth-title">Već si prijavljen</h2>
        <p className="muted">Nalog: <strong>{name}</strong></p>
        {(error || failure) && <p className="errors" role="alert">{error || failure}</p>}
        <a className="button" href="/dashboard">Otvori dashboard <ArrowRight size={18} /></a>
        <button className="button secondary" disabled={pending} onClick={() => void logout()}><LogOut size={18} /> Odjavi se</button>
      </div> : <div className="auth-form">
        <h2 id="auth-title">{mode === 'prijava' ? 'Dobro došao nazad' : 'Kreni sa treningom'}</h2>
        <p className="muted">{mode === 'prijava' ? 'Prijavi se i nastavi svoj plan.' : 'Napravi nalog i sačuvaj svoj prvi plan.'}</p>
        <div className="auth-switch" role="group" aria-label="Izaberi radnju">
          <button type="button" aria-pressed={mode === 'prijava'} onClick={() => { setMode('prijava'); setError(''); }}>Prijava</button>
          <button type="button" aria-pressed={mode === 'registracija'} onClick={() => { setMode('registracija'); setError(''); }}>Registracija</button>
        </div>
        {(error || failure) && <p className="errors" role="alert">{error || failure}</p>}
        <form className="form" onSubmit={event => void submit(event)}>
          <label>Korisničko ime<input name="korisnicko_ime" autoComplete="username" minLength={mode === 'registracija' ? 3 : undefined} maxLength={32} required /></label>
          <label>Lozinka<span className="password-field"><input name="lozinka" type={showPassword ? 'text' : 'password'} autoComplete={mode === 'prijava' ? 'current-password' : 'new-password'} minLength={mode === 'registracija' ? 12 : undefined} maxLength={128} required /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Sakrij lozinku' : 'Prikaži lozinku'}>{showPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button></span></label>
          {mode === 'registracija' && <p className="small">Korisničko ime ima 3–32 znaka. Koristi slova a–z, brojeve, tačku, crticu ili donju crtu. Lozinka ima 12–128 znakova.</p>}
          <button className="button" disabled={pending}>{pending ? 'Sačekaj…' : mode === 'prijava' ? 'Prijavi se' : 'Kreiraj nalog'} <ArrowRight size={18} /></button>
        </form>
      </div>}
    </section>
  </div>;
}
