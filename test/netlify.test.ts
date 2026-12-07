import type { APIGatewayProxyEvent, Context } from "aws-lambda";
import { expect, test } from "vitest";
import { netlifyApi } from "../netlify/functions/api.mjs";
import { openDatabase } from "../server/db.js";
import { sqlite } from "../server/veza.js";

const domen = "https://maratontrener.netlify.app";
type Zahtev = APIGatewayProxyEvent & { rawUrl: string };
function zahtev(izmene: Partial<Zahtev> = {}): Zahtev {
  return {
    path: "/.netlify/functions/api/profil",
    rawUrl: domen + "/api/profil",
    httpMethod: "GET",
    headers: { host: "interni-host" },
    body: null,
    isBase64Encoded: false,
    ...izmene,
  } as Zahtev;
}

test("Netlify prosleđuje HTTPS API i zadržava zaštitu zahteva", async () => {
  const baza = sqlite(openDatabase(":memory:"));
  const obradi = netlifyApi(baza);
  const context = {} as Context;
  try {
    const profil = await obradi(zahtev(), context);
    expect(profil.statusCode).toBe(200);
    expect(JSON.parse(profil.body)).toEqual({ korisnicko_ime: null });
    expect(
      (
        await obradi(
          zahtev({ rawUrl: "http://maratontrener.netlify.app/api/profil" }),
          context,
        )
      ).statusCode,
    ).toBe(400);
    const odjava = (origin: string) =>
      obradi(
        zahtev({
          path: "/api/profil",
          httpMethod: "POST",
          headers: { "content-type": "application/json", origin },
          body: JSON.stringify({ radnja: "odjava" }),
        }),
        context,
      );
    expect((await odjava("https://primer.rs")).statusCode).toBe(403);
    const odgovor = await odjava(domen);
    expect(odgovor.statusCode).toBe(200);
    expect(
      JSON.stringify([odgovor.headers, odgovor.multiValueHeaders]),
    ).toContain("Secure");
  } finally {
    await baza.close();
  }
});
