// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { Account } from '../src/Account.js';
import { storedDocument } from '../src/Documents.js';

afterEach(cleanup);

test('prijava i registracija imaju odvojene stranice i vidljivu lozinku na zahtev', async () => {
  render(<Account mode="registracija" name={null} failure="" />);
  expect(screen.getByRole('heading', { name: 'Kreni sa treningom' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Prijava' }).getAttribute('href')).toBe('/prijava');
  const password = screen.getByLabelText('Lozinka');
  expect(password.getAttribute('type')).toBe('password');
  await userEvent.click(screen.getByRole('button', { name: 'Prikaži lozinku' }));
  expect(password.getAttribute('type')).toBe('text');
});

test('lokalni dokument se čuva i briše iz IndexedDB', async () => {
  const document = { name: 'plan.md', bytes: new TextEncoder().encode('# Plan').buffer };
  await storedDocument(document);
  expect((await storedDocument())?.name).toBe('plan.md');
  await storedDocument(null);
  expect(await storedDocument()).toBeUndefined();
});
