import { generatePlan, type PlanInput } from "../shared/logic.js";
import type { Baza, Upiti } from "./veza.js";

export async function savePlan(db: Baza, owner: string, plan: PlanInput) {
  return db.transakcija(async (upiti) => {
    const red = await upiti
      .prepare(
        `INSERT INTO planovi (vlasnik, ime, datum_trke, distanca, nivo, dana_nedeljno, dani,
        dugi_dan, tempo, baza_km, pocetak, grad, km_odjednom)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 'beograd', ?) RETURNING id`,
      )
      .get<{ id: number }>(
        owner,
        plan.ime,
        plan.datum_trke,
        plan.distanca,
        plan.nivo,
        plan.dani.length,
        JSON.stringify(plan.dani),
        plan.dugi_dan,
        plan.tempo,
        plan.pocetak,
        plan.km_odjednom,
      );
    if (!red) throw new Error("Plan nije sačuvan.");
    await upisiTreninge(upiti, red.id, generatePlan(plan));
    return red.id;
  });
}

export async function upisiTreninge(
  db: Upiti,
  planId: number,
  treninzi: ReturnType<typeof generatePlan>,
) {
  if (!treninzi.length) return;
  const vrednosti = treninzi.map(() => "(?, ?, ?, ?, ?, ?, ?)").join(", ");
  await db
    .prepare(
      `INSERT INTO treninzi (plan_id, datum, nedelja, tip, trajanje, plan_km, ciljni_tempo)
      VALUES ${vrednosti}`,
    )
    .run(
      ...treninzi.flatMap((t) => [
        planId,
        t.datum,
        t.nedelja,
        t.tip,
        t.trajanje,
        t.plan_km,
        t.ciljni_tempo,
      ]),
    );
}
