import { useState } from 'react';
import type { FormEvent } from 'react';
import { Eye, EyeOff, LogOut, X } from 'lucide-react';
import { api, message } from './api.js';
import { Dialog } from './Dialog.js';

export function Account({ name, failure, close }: { name: string | null; failure: string; close: () => void }) {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [mode, setMode] = useState<'prijava' | 'registracija'>('prijava');
  const [showPassword, setShowPassword] = useState(false);

  async function submit(radnja: string, fields = {}) {
    setError('');
    setPending(true);
    try {
      await api('/api/profil', 'POST', { ...fields, radnja });
      location.reload();
    } catch (failure) {
      setError(message(failure));
      setPending(false);
    }
  }

  function send(event: FormEvent<HTMLFormElement>, action: string) {
    event.preventDefault();
    void submit(action, Object.fromEntries(new FormData(event.currentTarget)));
  }

  return <Dialog id="account-dialog" label="account-title" close={close}>
    <div className="account-header"><div><span className="eyebrow">MARATON TRENER / NALOG</span><h2 id="account-title">{name ? 'Moj nalog' : 'Tvoj sledeći korak'}</h2></div>
      <button type="button" className="icon-button" onClick={close} aria-label="Zatvori"><X size={20} /></button></div>
    {(error || failure) && <p id="account-error" className="errors" role="alert">{error || failure}</p>}
    {name ? <section className="form" id="signed-in">
      <p>Prijavljen nalog: {name}</p>
      <button className="button secondary" disabled={pending} onClick={() => void submit('odjava')}><LogOut size={17} /> Odjavi se</button>
    </section> : <section className="account-content">
      <p className="account-intro">Prijavi se da nastaviš sa svojim planom treninga ili otvori nalog za prvu trku.</p>
      <div className="account-tabs" role="tablist" aria-label="Vrsta naloga">
        <button type="button" role="tab" aria-selected={mode === 'prijava'} onClick={() => { setMode('prijava'); setError(''); }}>Prijava</button>
        <button type="button" role="tab" aria-selected={mode === 'registracija'} onClick={() => { setMode('registracija'); setError(''); }}>Novi nalog</button>
      </div>
      {mode === 'prijava' ? <form className="form account-form" aria-labelledby="login-title" onSubmit={event => send(event, 'prijava')}>
        <h3 id="login-title" className="visually-hidden">Prijava</h3>
        <label>Korisničko ime<input name="korisnicko_ime" autoComplete="username" required /></label>
        <label>Lozinka<span className="password-field"><input name="lozinka" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Sakrij lozinku' : 'Prikaži lozinku'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
        <button className="button" disabled={pending}>{pending ? 'Prijavljivanje…' : 'Prijavi se'}</button>
      </form> : <form id="register-form" className="form account-form" aria-labelledby="register-title" onSubmit={event => send(event, 'registracija')}>
        <h3 id="register-title" className="visually-hidden">Kreiraj nalog</h3>
        <label>Korisničko ime<input name="korisnicko_ime" autoComplete="username" required /></label>
        <label>Lozinka<span className="password-field"><input name="lozinka" type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={12} required /><button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Sakrij lozinku' : 'Prikaži lozinku'}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
        <p className="small">Za korisničko ime koristi 3–32 znaka (a–z, brojeve, tačku, crticu ili donju crtu). Lozinka ima 12–128 znakova.</p>
        <button className="button" disabled={pending}>{pending ? 'Kreiranje naloga…' : 'Kreiraj nalog'}</button>
      </form>}
    </section>}
  </Dialog>;
}
