// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { Ulaz } from '../src/produkt/Ulaz.js';

afterEach(cleanup);

test('prijava i registracija dele isti obrazac i otkrivaju lozinku na zahtev', async () => {
  render(
    <Ulaz profil={null} greska="" ucitavanje={false} povratak="/dashboard" />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Registracija' }));
  expect(screen.getByRole('heading', { name: 'Napravi nalog' })).toBeTruthy();
  expect(
    screen
      .getByRole('button', { name: 'Registracija' })
      .getAttribute('aria-pressed'),
  ).toBe('true');
  const password = screen.getByLabelText('Lozinka');
  expect(password.getAttribute('type')).toBe('password');
  await userEvent.click(
    screen.getByRole('button', { name: 'Prikaži lozinku' }),
  );
  expect(password.getAttribute('type')).toBe('text');
});
