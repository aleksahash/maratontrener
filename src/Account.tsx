import { useState } from 'react';
import type { FormEvent } from 'react';
import { api, message } from './api.js';
import { Dialog } from './Dialog.js';

export function Account({ name, failure, close }: { name: string | null; failure: string; close: () => void }) {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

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
    <div className="split"><h2 id="account-title">Moj nalog</h2>
      <button type="button" className="button secondary" onClick={close}>Zatvori</button></div>
    {(error || failure) && <p id="account-error" className="errors" role="alert">{error || failure}</p>}
    {name ? <section className="form" id="signed-in">
      <p>Prijavljen nalog: {name}</p>
      <button className="button secondary" disabled={pending} onClick={() => void submit('odjava')}>Odjavi se</button>
    </section> : <section className="account-forms">
      <form className="form" aria-labelledby="login-title" onSubmit={event => send(event, 'prijava')}>
        <h3 id="login-title">Prijava</h3>
        <label>Korisničko ime<input name="korisnicko_ime" autoComplete="username" required /></label>
        <label>Lozinka<input name="lozinka" type="password" autoComplete="current-password" required /></label>
        <button className="button" disabled={pending}>Prijavi se</button>
      </form>
      <form id="register-form" className="form" aria-labelledby="register-title" onSubmit={event => send(event, 'registracija')}>
        <h3 id="register-title">Kreiraj nalog</h3>
        <label>Korisničko ime<input name="korisnicko_ime" autoComplete="username" required /></label>
        <label>Lozinka<input name="lozinka" type="password" autoComplete="new-password" required /></label>
        <p className="small">Za korisničko ime koristi 3–32 znaka (a–z, brojeve, tačku, crticu ili donju crtu). Lozinka ima 12–128 znakova.</p>
        <button className="button" disabled={pending}>Kreiraj nalog</button>
      </form>
    </section>}
  </Dialog>;
}
