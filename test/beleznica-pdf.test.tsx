// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, expect, it } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import Beleznica from '../src/produkt/Beleznica.js';
import { storedDocument } from '../src/produkt/dokument-skladiste.js';

afterEach(cleanup);

it('prihvata PDF i odbija prevelik dokument pre čitanja', async () => {
  render(<Beleznica />);
  const izbor = screen.getByLabelText('Otvori dokument') as HTMLInputElement;
  expect(izbor.accept).toContain('.pdf');
  const veliko = new File([new Uint8Array(21 * 1024 * 1024)], 'veliko.pdf', {
    type: 'application/pdf',
  });
  fireEvent.change(izbor, { target: { files: [veliko] } });
  expect((await screen.findByRole('alert')).textContent).toContain('20 MB');
});

it('čuva i ponovo pronalazi ranije sačuvani PDF', async () => {
  const dokument = {
    name: 'plan.pdf',
    bytes: new Uint8Array([37, 80, 68, 70]).buffer,
  };
  await storedDocument(dokument);
  await waitFor(async () =>
    expect((await storedDocument())?.name).toBe('plan.pdf'),
  );
  await storedDocument(null);
});
