import type { Request, Response } from "express";
import { query } from "../../config/db.js";
import { world } from "../../seed/world.seed.js";
import { lobby } from "../../services/lobby/index.js";
import { storeSave } from "../../services/progress.service.js";
import type { BoardEntry, Save } from "../../types/world.types.js";
import type * as dto from "./dto/post.dto.js";

/** Max distance (m) between the reported player position and a spawn on pickup. */
const PICKUP_TOLERANCE = 8;

type Locals = { save: Save };

export async function collectItem(
  req: Request<dto.collectItem.params, unknown, dto.collectItem.body>,
  res: Response<dto.collectItem.response | dto.collectItem.error, Locals>,
): Promise<void> {
  const save = res.locals.save;
  const spawn = world.spawns.find((s) => s.spawn_id === req.params.spawn_id);
  if (!spawn) {
    res.status(404).json({ message: "Nothing to pick up there" });
    return;
  }
  // items are shared: whoever gets there first takes it, and it grows back for everyone
  if (lobby.isTaken(spawn.spawn_id)) {
    res.status(409).json({ message: "Someone just grabbed that one. It grows back soon." });
    return;
  }
  const x = Number(req.body?.x);
  const z = Number(req.body?.z);
  if (!Number.isFinite(x) || !Number.isFinite(z)) {
    res.status(400).json({ message: "x and z are required numbers" });
    return;
  }
  if (Math.hypot(x - spawn.x, z - spawn.z) > PICKUP_TOLERANCE) {
    res.status(409).json({ message: "Too far away to pick that up" });
    return;
  }
  lobby.take(spawn.spawn_id);
  save.inventory[spawn.item_id] = (save.inventory[spawn.item_id] ?? 0) + 1;
  await storeSave(save);
  const item = world.items.find((i) => i.item_id === spawn.item_id);
  res.status(200).json({ message: `Picked up ${item?.name ?? "an item"}`, save, item_id: spawn.item_id });
}

/** Missions are repeatable: a finished one can be taken on again. */
export async function acceptQuest(
  req: Request<dto.acceptQuest.params>,
  res: Response<dto.acceptQuest.response | dto.acceptQuest.error, Locals>,
): Promise<void> {
  const save = res.locals.save;
  const quest = world.quests.find((q) => q.quest_id === req.params.quest_id);
  if (!quest) {
    res.status(404).json({ message: "Quest not found" });
    return;
  }
  if (save.quests[quest.quest_id] === "active") {
    res.status(409).json({ message: "You are already on this mission" });
    return;
  }
  save.quests[quest.quest_id] = "active";
  await storeSave(save);
  res.status(200).json({ message: `Accepted: ${quest.title}`, save });
}

export async function turnInQuest(
  req: Request<dto.turnInQuest.params>,
  res: Response<dto.turnInQuest.response | dto.turnInQuest.error, Locals>,
): Promise<void> {
  const save = res.locals.save;
  const quest = world.quests.find((q) => q.quest_id === req.params.quest_id);
  if (!quest) {
    res.status(404).json({ message: "Quest not found" });
    return;
  }
  if (save.quests[quest.quest_id] !== "active") {
    res.status(409).json({ message: "Quest is not active" });
    return;
  }
  const have = save.inventory[quest.item_id] ?? 0;
  if (have < quest.required) {
    res.status(409).json({ message: `Need ${quest.required}, carrying ${have}` });
    return;
  }

  save.inventory[quest.item_id] = have - quest.required;
  save.quests[quest.quest_id] = "done";
  save.completions[quest.quest_id] = (save.completions[quest.quest_id] ?? 0) + 1;
  save.gifts += quest.reward_gifts;
  // the items for this mission grow back, so it can be done again
  const respawn = new Set(world.spawns.filter((s) => s.item_id === quest.item_id).map((s) => s.spawn_id));
  save.collected_spawns = save.collected_spawns.filter((id) => !respawn.has(id));
  lobby.release(respawn);
  await storeSave(save);

  const giver = world.villagers.find((v) => v.villager_id === quest.giver_id);
  const rows = await query<{ id: number; created_at: string | Date }>(
    "INSERT INTO board_entries (player_id, villager_name, toy) VALUES ($1, $2, $3) RETURNING id, created_at",
    [save.player_id, giver?.name ?? "An elf", quest.reward_toy],
  );
  const entry: BoardEntry = {
    entry_id: `BRD-${rows[0].id}`,
    player_name: save.username,
    villager_name: giver?.name ?? "An elf",
    toy: quest.reward_toy,
    at: new Date(rows[0].created_at).toISOString(),
  };
  lobby.publish({ t: "event", kind: "board", text: `${entry.villager_name} made ${entry.toy} with ${save.username}` });

  res.status(200).json({ message: `${quest.reward_toy} added to the sack`, save, entry });
}
