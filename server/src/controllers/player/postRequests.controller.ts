import type { Request, Response } from "express";
import { store } from "../../config/store.js";
import { world } from "../../seed/world.seed.js";
import { publishVillageChange } from "../../services/village-sse/index.js";
import { generateBoardEntryId, generateSaveId } from "../../utils/generateId.js";
import { cleanPlayerName } from "../../utils/validation.js";
import type { BoardEntry, Save } from "../../types/world.types.js";
import type * as dto from "./dto/post.dto.js";

/** Max distance (m) between the reported player position and a spawn on pickup. */
const PICKUP_TOLERANCE = 8;
const START = { x: 0, z: 18, heading: Math.PI };

type Locals = { save: Save };

export function createSave(
  req: Request<unknown, unknown, dto.createSave.body>,
  res: Response<dto.createSave.response | dto.createSave.error>,
): void {
  const name = cleanPlayerName(req.body?.player_name ?? "Santa");
  if (!name) {
    res.status(400).json({ message: "player_name must be 1-24 letters, numbers or spaces" });
    return;
  }
  const now = new Date().toISOString();
  const save: Save = {
    save_id: generateSaveId(),
    player_name: name,
    quests: {},
    inventory: {},
    collected_spawns: [],
    gifts: 0,
    position: { ...START },
    launched: false,
    created_at: now,
    updated_at: now,
  };
  store.putSave(save);
  res.status(201).json({ message: "Save created", save });
}

export function collectItem(
  req: Request<dto.collectItem.params, unknown, dto.collectItem.body>,
  res: Response<dto.collectItem.response | dto.collectItem.error, Locals>,
): void {
  const save = res.locals.save;
  const spawn = world.spawns.find((s) => s.spawn_id === req.params.spawn_id);
  if (!spawn) {
    res.status(404).json({ message: "Nothing to pick up there" });
    return;
  }
  if (save.collected_spawns.includes(spawn.spawn_id)) {
    res.status(409).json({ message: "Already collected" });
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

  save.collected_spawns.push(spawn.spawn_id);
  save.inventory[spawn.item_id] = (save.inventory[spawn.item_id] ?? 0) + 1;
  store.putSave(save);

  const item = world.items.find((i) => i.item_id === spawn.item_id);
  res.status(200).json({ message: `Picked up ${item?.name ?? "an item"}`, save, item_id: spawn.item_id });
}

export function acceptQuest(
  req: Request<dto.acceptQuest.params>,
  res: Response<dto.acceptQuest.response | dto.acceptQuest.error, Locals>,
): void {
  const save = res.locals.save;
  const quest = world.quests.find((q) => q.quest_id === req.params.quest_id);
  if (!quest) {
    res.status(404).json({ message: "Quest not found" });
    return;
  }
  if (save.quests[quest.quest_id]) {
    res.status(409).json({ message: `Quest is already ${save.quests[quest.quest_id]}` });
    return;
  }
  save.quests[quest.quest_id] = "active";
  store.putSave(save);
  res.status(200).json({ message: `Accepted: ${quest.title}`, save });
}

export function turnInQuest(
  req: Request<dto.turnInQuest.params>,
  res: Response<dto.turnInQuest.response | dto.turnInQuest.error, Locals>,
): void {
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
  save.gifts += quest.reward_gifts;
  store.putSave(save);

  const giver = world.villagers.find((v) => v.villager_id === quest.giver_id);
  const entry: BoardEntry = {
    entry_id: generateBoardEntryId(),
    player_name: save.player_name,
    villager_name: giver?.name ?? "An elf",
    toy: quest.reward_toy,
    at: new Date().toISOString(),
  };
  store.addBoardEntry(entry);
  publishVillageChange(); // after the write, as with publishQueueChange()

  res.status(200).json({ message: `${quest.reward_toy} added to the sack`, save, entry });
}

export function launchSleigh(
  _req: Request<dto.launchSleigh.params>,
  res: Response<dto.launchSleigh.response | dto.launchSleigh.error, Locals>,
): void {
  const save = res.locals.save;
  const missing = world.quests.filter((q) => save.quests[q.quest_id] !== "done");
  if (missing.length > 0) {
    res.status(409).json({ message: `The sack is not full yet: ${missing.length} toy batch(es) to go` });
    return;
  }
  save.launched = true;
  store.putSave(save);
  res.status(200).json({ message: "The sleigh is off!", save });
}
