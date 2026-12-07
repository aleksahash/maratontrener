export type LokalniDokument = { name: string; bytes: ArrayBuffer };
export const podrzan = /\.(md|markdown|docx|pdf)$/i;
export const najvecaDatoteka = 20 * 1024 * 1024;
export function storedDocument(
  promena?: LokalniDokument | null,
): Promise<LokalniDokument | undefined> {
  return new Promise((resolve, reject) => {
    const otvaranje = indexedDB.open('maraton-trener-dokumenti', 1);
    otvaranje.onupgradeneeded = () =>
      otvaranje.result.createObjectStore('dokumenti');
    otvaranje.onerror = () => reject(otvaranje.error);
    otvaranje.onsuccess = () => {
      const baza = otvaranje.result;
      const transakcija = baza.transaction('dokumenti', 'readwrite');
      const dokumenti = transakcija.objectStore('dokumenti');
      let sacuvan: LokalniDokument | undefined;
      if (promena === undefined) {
        const citanje = dokumenti.get('poslednji');
        citanje.onsuccess = () => {
          const dokument = citanje.result;
          if (
            typeof dokument?.name === 'string' &&
            podrzan.test(dokument.name) &&
            Object.prototype.toString.call(dokument.bytes) ===
              '[object ArrayBuffer]' &&
            dokument.bytes.byteLength > 0 &&
            dokument.bytes.byteLength <= najvecaDatoteka
          )
            sacuvan = dokument;
          else if (dokument !== undefined) dokumenti.delete('poslednji');
        };
      } else if (promena === null) dokumenti.delete('poslednji');
      else dokumenti.put(promena, 'poslednji');
      transakcija.oncomplete = () => {
        baza.close();
        resolve(sacuvan);
      };
      transakcija.onabort = () => {
        baza.close();
        reject(transakcija.error);
      };
    };
  });
}
