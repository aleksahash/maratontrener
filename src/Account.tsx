import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, LogOut } from 'lucide-react';
import { api, message } from './api.js';

type Mode = 'prijava' | 'registracija';

export function Account({ initialMode, name, failure, loading, returnTo }: {
  initialMode: Mode; name: string | null; failure: string; loading: boolean; returnTo: string;
}) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => { if (error || failure) errorRef.current?.focus(); }, [error, failure]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      await api('/api/profil', 'POST', {
        ...Object.fromEntries(new FormData(event.currentTarget)), radnja: mode,
      });
      location.assign(returnTo);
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

  const registering = mode === 'registracija';
  const heading = name ? 'Moj nalog' : registering ? 'Kreiraj nalog' : 'Prijavi se';
  const switchMode = (next: Mode) => {
    setMode(next);
    setError('');
    setShowPassword(false);
  };

  return <div className="auth-layout">
    <section className="heading"><h1>{heading}</h1>
      <p>{name ? <>Prijavljen nalog <strong>{name}</strong></> : 'Sačuvaj svoj plan i nastavi tamo gde si stao.'}</p>
      <img src="/marathon-hero.webp" width={960} height={1200} alt="" />
    </section>
    <section className="panel auth-forms" aria-label={heading} aria-busy={pending || loading}>
      {(error || failure) && <p className="errors" role="alert" tabIndex={-1} ref={errorRef}>{error || failure}</p>}
      {loading ? <p role="status">Provera naloga…</p> : name ? <div className="actions">
        <a className="button" href="/dashboard">Otvori pregled <ArrowRight size={18} aria-hidden="true" /></a>
        <button className="button secondary" disabled={pending} onClick={() => void logout()}><LogOut size={18} aria-hidden="true" /> Odjavi se</button>
      </div> : <>
        <div className="auth-switch" role="group" aria-label="Pristup nalogu">
          <button className="button secondary" type="button" disabled={pending} aria-pressed={!registering} onClick={() => switchMode('prijava')}>Prijava</button>
          <button className="button secondary" type="button" disabled={pending} aria-pressed={registering} onClick={() => switchMode('registracija')}>Registracija</button>
        </div>
        <form key={mode} className="form" onSubmit={event => void submit(event)}>
          <label>Korisničko ime<input name="korisnicko_ime" autoComplete="username" autoCapitalize="none" spellCheck={false} minLength={registering ? 3 : undefined} maxLength={32} required /></label>
          <div className="form-field"><label htmlFor="account-password">Lozinka</label>
            <span className="password-field"><input id="account-password" name="lozinka" type={showPassword ? 'text' : 'password'} autoComplete={registering ? 'new-password' : 'current-password'} minLength={registering ? 12 : undefined} maxLength={128} required />
              <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Sakrij lozinku' : 'Prikaži lozinku'}>{showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}</button>
            </span>
          </div>
          {registering && <p className="small">Za korisničko ime koristi 3–32 znaka (slova a–z, brojeve, tačku, crticu ili donju crtu). Lozinka ima 12–128 znakova.</p>}
          <button className="button" disabled={pending}>{pending ? 'Sačekaj…' : heading} <ArrowRight size={18} aria-hidden="true" /></button>
        </form>
      </>}
    </section>
  </div>;
}
