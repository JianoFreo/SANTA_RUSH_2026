import type { Request, Response } from "express";
import { query } from "../../config/db.js";
import { city, kidsAwake } from "../../seed/city.seed.js";
import { activeRunOf, leaderboard, loadRun } from "../../services/city.service.js";
import { lobby } from "../../services/lobby/index.js";
import { loadSave, storeSave } from "../../services/progress.service.js";
import type { CityRun, Save } from "../../types/world.types.js";
import { generateRunId } from "../../utils/generateId.js";
import { isPoint } from "../../utils/validation.js";
import type * as dto from "./dto/post.dto.js";

type Locals = { save: Save };

const CHIMNEY_REACH = 5; // horizontal metres from the chimney
const DROP_GAP_MS = 900; // fastest two deliveries can follow each other
const BUST_GAP_MS = 2000; // one searchlight bust at a time
const GRACE_S = 20; // the night may run a little long (network, pause)

const nowSeconds = () => Date.now() / 1000;

/** One bust per BUST_GAP_MS: a single sweep of a searchlight is not three busts. */
async function countBust(runId: string): Promise<void> {
  await query(
    `UPDATE city_runs SET busted = busted + 1, last_busted_at = NOW()
      WHERE run_id = $1 AND status = 'active'
        AND (last_busted_at IS NULL OR NOW() - last_busted_at > make_interval(secs => $2))`,
    [runId, BUST_GAP_MS / 1000],
  );
}

/** Finishes a run. Clean endings return the undelivered gifts to the sack. */
async function finishRun(run: CityRun, save: Save, status: "finished" | "busted"): Promise<number> {
  const returned = status === "finished" ? Math.max(0, run.gifts_taken - run.delivered) : 0;
  await query("UPDATE city_runs SET status = $2, ended_at = NOW() WHERE run_id = $1 AND status = 'active'", [run.run_id, status]);
  if (returned) {
    save.gifts += returned;
    await storeSave(save);
  }
  lobby.publish({ t: "event", kind: "leaderboard", text: `${save.username} delivered ${run.delivered} gift${run.delivered === 1 ? "" : "s"}` });
  return returned;
}

async function ownActiveRun(runId: string, save: Save, res: Response): Promise<CityRun | null> {
  const run = await loadRun(runId);
  if (!run || run.player_id !== save.player_id) {
    res.status(404).json({ message: "Run not found" });
    return null;
  }
  if (run.status !== "active") {
    res.status(409).json({ message: "This night is already over" });
    return null;
  }
  return run;
}

/** Board the sleigh: every gift in the sack goes along for the night. */
export async function startRun(_req: Request, res: Response<dto.startRun.response | dto.startRun.error, Locals>): Promise<void> {
  const save = res.locals.save;
  const previous = await activeRunOf(save.player_id);
  if (previous) await finishRun(previous, save, "finished"); // an abandoned night: its gifts come back

  if (save.gifts <= 0) {
    res.status(409).json({ message: "Your sack is empty. Help the elves make some toys first." });
    return;
  }
  const runId = await generateRunId();
  await query("INSERT INTO city_runs (run_id, player_id, gifts_taken) VALUES ($1, $2, $3)", [runId, save.player_id, save.gifts]);
  save.gifts = 0;
  await storeSave(save);
  const run = (await loadRun(runId))!;
  res.status(201).json({ message: "The sleigh is off!", run, save, server_time: nowSeconds() });
}

export async function deliver(
  req: Request<dto.deliver.params, unknown, dto.deliver.body>,
  res: Response<dto.deliver.response | dto.deliver.error, Locals>,
): Promise<void> {
  const save = res.locals.save;
  const run = await ownActiveRun(req.params.run_id, save, res);
  if (!run) return;

  const elapsed = (Date.now() - Date.parse(run.started_at)) / 1000;
  if (elapsed > city.night_seconds + GRACE_S) {
    res.status(409).json({ message: "Dawn is breaking. Time to head home." });
    return;
  }
  if (run.delivered >= run.gifts_taken) {
    res.status(409).json({ message: "The sack is empty" });
    return;
  }
  const house = city.houses.find((h) => h.house_id === req.body?.house_id);
  if (!house) {
    res.status(404).json({ message: "No such house" });
    return;
  }
  if (run.delivered_houses.includes(house.house_id)) {
    res.status(409).json({ message: "You already left a gift here tonight" });
    return;
  }
  // chimneys are shared: one gift per house per night, from whoever gets there first
  if (lobby.chimneyDone(house.house_id)) {
    res.status(409).json({ message: "Another Santa already left a gift here tonight" });
    return;
  }
  if (!isPoint(req.body)) {
    res.status(400).json({ message: "x, y and z are required numbers" });
    return;
  }
  const { x, y, z } = req.body;
  const near = Math.hypot(x - house.chimney.x, z - house.chimney.z) <= CHIMNEY_REACH;
  const level = y >= house.chimney.top - 2 && y <= house.chimney.top + 9;
  if (!near || !level) {
    res.status(409).json({ message: "Get right over the chimney first" });
    return;
  }
  const last = await query<{ at: string | Date }>("SELECT MAX(delivered_at) AS at FROM deliveries WHERE run_id = $1", [run.run_id]);
  if (last[0]?.at && Date.now() - new Date(last[0].at).getTime() < DROP_GAP_MS) {
    res.status(429).json({ message: "Easy, one gift at a time" });
    return;
  }

  // the server decides if the kids were awake (lit window): that's a bust
  const t = nowSeconds();
  if (kidsAwake(house, t) && kidsAwake(house, t - 1)) {
    await countBust(run.run_id);
    const updated = (await loadRun(run.run_id))!;
    if (updated.busted >= city.max_busts) await finishRun(updated, save, "busted");
    res.status(200).json({ message: "Busted! The kids are still awake.", result: "busted", run: (await loadRun(run.run_id))! });
    return;
  }

  await query("INSERT INTO deliveries (run_id, house_id) VALUES ($1, $2)", [run.run_id, house.house_id]);
  await query("UPDATE city_runs SET delivered = delivered + 1 WHERE run_id = $1", [run.run_id]);
  lobby.markChimney(house.house_id);
  res.status(200).json({ message: "Delivered!", result: "delivered", run: (await loadRun(run.run_id))! });
}

/** A watch searchlight caught the sleigh (reported by the client, rate limited). */
export async function reportBusted(
  req: Request<dto.reportBusted.params, unknown, dto.reportBusted.body>,
  res: Response<dto.reportBusted.response | dto.reportBusted.error, Locals>,
): Promise<void> {
  const save = res.locals.save;
  const run = await ownActiveRun(req.params.run_id, save, res);
  if (!run) return;
  await countBust(run.run_id);
  const updated = (await loadRun(run.run_id))!;
  if (updated.busted >= city.max_busts) await finishRun(updated, save, "busted");
  res.status(200).json({ message: "Spotted by the night watch!", run: (await loadRun(run.run_id))! });
}

export async function endRun(
  req: Request<dto.endRun.params>,
  res: Response<dto.endRun.response | dto.endRun.error, Locals>,
): Promise<void> {
  const save = res.locals.save;
  const run = await loadRun(req.params.run_id);
  if (!run || run.player_id !== save.player_id) {
    res.status(404).json({ message: "Run not found" });
    return;
  }
  const returned = run.status === "active" ? await finishRun(run, save, "finished") : 0;
  const fresh = (await loadSave(save.player_id))!;
  res.status(200).json({
    message: returned ? `${returned} undelivered gift(s) went back in your sack` : "Night over",
    run: (await loadRun(run.run_id))!,
    save: fresh,
    leaderboard: await leaderboard(10),
    returned,
  });
}

