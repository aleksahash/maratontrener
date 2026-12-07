import type {
  APIGatewayProxyEvent,
  APIGatewayProxyResult,
  Context,
} from "aws-lambda";
import { isIP } from "node:net";
import { resolve } from "node:path";
import serverless from "serverless-http";
import { napraviAplikaciju } from "../../server/aplikacija.js";
import { postgres, type Baza } from "../../server/veza.js";

type NetlifyZahtev = APIGatewayProxyEvent & { rawUrl: string };

function greska(statusCode: number, message: string): APIGatewayProxyResult {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
    body: JSON.stringify({ message }),
  };
}

export function netlifyApi(baza: Baza) {
  const obradi = serverless(
    napraviAplikaciju(baza, resolve("dist/client"), {
      produkcija: true,
      bezbedanKolacic: true,
      baza: "",
      posrednik: undefined,
    }),
  );
  return async (event: NetlifyZahtev, context: Context) => {
    const url = URL.parse(event.rawUrl);
    if (url?.protocol !== "https:")
      return greska(400, "Produkcija zahteva HTTPS vezu.");
    const path = event.path.replace(
      /^\/\.netlify\/functions\/api(?=\/|$)/,
      "/api",
    );
    if (!path.startsWith("/api/"))
      return greska(404, "Putanja nije pronađena.");
    const headers = Object.fromEntries(
      Object.entries(event.headers ?? {}).map(([key, value]) => [
        key.toLowerCase(),
        value,
      ]),
    );
    headers.host = url.host;
    const adresa = headers["x-nf-client-connection-ip"];
    const identity = event.requestContext?.identity;
    const sourceIp =
      identity?.sourceIp || (adresa && isIP(adresa) ? adresa : "nepoznata");
    return (await obradi(
      {
        ...event,
        headers,
        path,
        requestPath: path,
        requestContext: {
          ...event.requestContext,
          identity: { ...identity, sourceIp },
        },
      },
      context,
    )) as APIGatewayProxyResult;
  };
}

let aplikacija: Promise<ReturnType<typeof netlifyApi>> | undefined;

async function pokreni() {
  const adresa = process.env.DATABASE_URL;
  const sertifikat = process.env.SUPABASE_CA_BASE64;
  if (!adresa || !sertifikat)
    throw new Error("Nedostaje Supabase konfiguracija na Netlify-u.");
  const baza = await postgres(adresa, undefined, {
    ca: Buffer.from(sertifikat, "base64").toString("ascii"),
    max: 1,
  });
  return netlifyApi(baza);
}

export async function handler(event: NetlifyZahtev, context: Context) {
  context.callbackWaitsForEmptyEventLoop = false;
  aplikacija ??= pokreni().catch((error: unknown) => {
    aplikacija = undefined;
    throw error;
  });
  try {
    return await (
      await aplikacija
    )(event, context);
  } catch (error) {
    console.error(
      "Netlify API nije obradio zahtev.",
      error instanceof Error && "code" in error ? error.code : "",
    );
    return greska(503, "Server trenutno nije dostupan. Pokušaj ponovo.");
  }
}
