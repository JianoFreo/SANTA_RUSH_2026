import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { store } from "../config/store.js";
import { world } from "../seed/world.seed.js";

const app = createApp();

async function newSave() {
  const res = await request(app).post("/api/player/saves").send({ player_name: "Tester" });
  expect(res.status).toBe(201);
  return res.body.save.save_id as string;
}

beforeEach(() => store.reset());

describe("world", () => {
  it("serves the world with a consistent quest/spawn layout", async () => {
    const res = await request(app).get("/api/world");
    expect(res.status).toBe(200);
    for (const quest of world.quests) {
      const spawns = world.spawns.filter((s) => s.item_id === quest.item_id);
      expect(spawns.length, quest.quest_id).toBeGreaterThanOrEqual(quest.required);
      expect(world.villagers.some((v) => v.villager_id === quest.giver_id)).toBe(true);
    }
    expect(res.body.world.gifts_goal).toBe(23);
  });

  it("returns JSON 404 for unknown api routes", async () => {
    const res = await request(app).get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body.message).toMatch(/No route/);
  });
});

describe("player progression", () => {
  it("generates sequential readable save ids", async () => {
    const a = await newSave();
    const b = await newSave();
    expect(a).toMatch(/^SAVE-\d{2}-\d{4}-0001$/);
    expect(b).toMatch(/-0002$/);
  });

  it("rejects pickups from too far away and duplicates", async () => {
    const id = await newSave();
    const spawn = world.spawns[0];
    const far = await request(app).post(`/api/player/saves/${id}/collect/${spawn.spawn_id}`).send({ x: 0, z: 0 });
    expect(far.status).toBe(409);
    const ok = await request(app)
      .post(`/api/player/saves/${id}/collect/${spawn.spawn_id}`)
      .send({ x: spawn.x, z: spawn.z });
    expect(ok.status).toBe(200);
    const dup = await request(app)
      .post(`/api/player/saves/${id}/collect/${spawn.spawn_id}`)
      .send({ x: spawn.x, z: spawn.z });
    expect(dup.status).toBe(409);
  });

  it("runs a full quest, then refuses launch until every quest is done", async () => {
    const id = await newSave();
    const quest = world.quests[0];

    const early = await request(app).post(`/api/player/saves/${id}/quests/${quest.quest_id}/turn-in`);
    expect(early.status).toBe(409);

    expect((await request(app).post(`/api/player/saves/${id}/quests/${quest.quest_id}/accept`)).status).toBe(200);

    const spawns = world.spawns.filter((s) => s.item_id === quest.item_id).slice(0, quest.required);
    for (const s of spawns) {
      await request(app).post(`/api/player/saves/${id}/collect/${s.spawn_id}`).send({ x: s.x, z: s.z });
    }

    const done = await request(app).post(`/api/player/saves/${id}/quests/${quest.quest_id}/turn-in`);
    expect(done.status).toBe(200);
    expect(done.body.save.gifts).toBe(quest.reward_gifts);
    expect(done.body.save.inventory[quest.item_id]).toBe(0);

    const board = await request(app).get("/api/world/board");
    expect(board.body.board[0].toy).toBe(quest.reward_toy);

    const launch = await request(app).post(`/api/player/saves/${id}/launch`);
    expect(launch.status).toBe(409);
  });

  it("validates save ids and position updates", async () => {
    expect((await request(app).get("/api/player/saves/bad")).status).toBe(400);
    const id = await newSave();
    const bad = await request(app).patch(`/api/player/saves/${id}`).send({ position: { x: 9999, z: 0, heading: 0 } });
    expect(bad.status).toBe(400);
    const good = await request(app).patch(`/api/player/saves/${id}`).send({ position: { x: 5, z: 5, heading: 1 } });
    expect(good.body.save.position).toEqual({ x: 5, z: 5, heading: 1 });
  });
});
