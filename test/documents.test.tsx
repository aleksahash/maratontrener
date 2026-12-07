// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import Documents from '../src/produkt/Beleznica.js';

afterEach(cleanup);

function select(name: string, data: BlobPart) {
  fireEvent.change(screen.getByLabelText('Otvori dokument'), {
    target: { files: [new File([data], name)] },
  });
}

it('renders GFM locally and restores only documents explicitly remembered', async () => {
  const markdown =
    '| Dan | Km |\n| --- | --- |\n| Sreda | 8 |\n\n![Fotografija](https://example.org/photo.jpg)';
  const first = render(<Documents />);
  select('tempo.md', markdown);
  expect(await screen.findByRole('cell', { name: 'Sreda' })).toBeTruthy();
  expect(screen.queryByRole('img')).toBeNull();
  first.unmount();
  const second = render(<Documents />);
  expect(screen.queryByText('tempo.md')).toBeNull();
  select('tempo.md', markdown);
  fireEvent.click(
    await screen.findByRole('button', { name: 'Zapamti dokument na uređaju' }),
  );
  await screen.findByText('Zapamćen dokument · tempo.md');
  second.unmount();
  const third = render(<Documents />);
  expect(await screen.findByRole('cell', { name: 'Sreda' })).toBeTruthy();
  fireEvent.click(
    screen.getByRole('button', { name: 'Ukloni zapamćeni dokument' }),
  );
  await waitFor(() =>
    expect(screen.queryByText('Zapamćen dokument · tempo.md')).toBeNull(),
  );
  third.unmount();
  render(<Documents />);
  expect(screen.queryByText('tempo.md')).toBeNull();
});

it('čita pravi DOCX i prijavljuje oštećene datoteke', async () => {
  render(<Documents />);
  select(
    'oporavak.docx',
    Uint8Array.from(readFileSync('test/fixtures/oporavak.docx')).buffer,
  );
  expect(await screen.findByText('Lagano trcanje posle odmora.')).toBeTruthy();
  select('ostecen.docx', 'broken');
  expect((await screen.findByRole('alert')).textContent).toContain(
    'ne može da se pročita',
  );
  select('vezbe.pdf', '%PDF-1.4');
  expect((await screen.findByRole('alert')).textContent).toContain(
    'ne može da se pročita',
  );
});

it('clears an unsupported document saved by an older version', async () => {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('maraton-trener-dokumenti', 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore('dokumenti');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('dokumenti', 'readwrite');
      transaction
        .objectStore('dokumenti')
        .put({ name: 'vezbe.pdf', bytes: new ArrayBuffer(0) }, 'poslednji');
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
    render(<Documents />);
    await waitFor(async () => {
      const saved = await new Promise<unknown>((resolve, reject) => {
        const request = db
          .transaction('dokumenti')
          .objectStore('dokumenti')
          .get('poslednji');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      expect(saved).toBeUndefined();
    });
    expect(screen.queryByText('vezbe.pdf', { exact: false })).toBeNull();
  } finally {
    db.close();
  }
});

it('keeps local preview available when browser storage is unavailable', async () => {
  const failure = vi.spyOn(indexedDB, 'open').mockImplementation(() => {
    throw new Error('unavailable');
  });
  try {
    render(<Documents />);
    expect((await screen.findByRole('alert')).textContent).toContain(
      'memorija nije dostupna',
    );
    select('brdo.md', '# Uspon');
    expect(await screen.findByRole('heading', { name: 'Uspon' })).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'Zapamti dokument na uređaju' }),
    );
    await screen.findByText('Promena nije sačuvana u lokalnoj memoriji.');
    expect(screen.getByRole('heading', { name: 'Uspon' })).toBeTruthy();
  } finally {
    failure.mockRestore();
  }
});
