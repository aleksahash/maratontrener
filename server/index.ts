import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { napraviAplikaciju } from "./aplikacija.js";
import { openDatabase } from "./db.js";
import { podesavanja } from "./pokretanje.js";
import { postgres, sqlite } from "./veza.js";

export function makeServer(
  db: Parameters<typeof napraviAplikaciju>[0],
  clientPath = fileURLToPath(new URL("../client", import.meta.url)),
  postavke = podesavanja(),
) {
  return napraviAplikaciju(db, clientPath, postavke);
}

async function pokreni() {
  if (
    !process.env.DATABASE_URL &&
    !process.env.DB_PATH &&
    existsSync(".env.local")
  )
    process.loadEnvFile(".env.local");
  if (process.env.MARATON_ENV_FILE)
    process.loadEnvFile(process.env.MARATON_ENV_FILE);
  const postavke = podesavanja();
  const host = process.env.HOST ?? "127.0.0.1";
  const port = Number(process.env.PORT ?? 3000);
  const db = postavke.adresaBaze
    ? await postgres(postavke.adresaBaze, process.env.SUPABASE_CA_FILE)
    : sqlite(openDatabase(postavke.baza));
  const server = makeServer(db, undefined, postavke).listen(port, host, () =>
    console.log(`Maratontrener · http://${host}:${port}`),
  );
  const stop = () =>
    server.close(() => {
      void Promise.resolve(db.close()).catch(console.error);
    });
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  void pokreni().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
