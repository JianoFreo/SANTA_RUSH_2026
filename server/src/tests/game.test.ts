import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import request from "supertest";
import { WebSocket } from "ws";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { closeDb, connectNeon, truncateAll } from "../config/db.js";
import { world } from "../seed/world.seed.js";
import { city, kidsAwake } from "../seed/city.seed.js";
import { attachRealtime, lobby } from "../services/lobby/index.js";
import { resetLoginThrottle } from "../controllers/auth/postRequests.controller.js";
import type { ServerMessage } from "../types/realtime.types.js";

const app = createApp();

async function signUp(username: string) {
  const res = await request(app).post("/api/auth/sign-up").send({ username, password: "snowflake1" });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return { token: res.body.token as string, playerId: res.body.save.player_id as string, username };
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

beforeEach(async () => {
  await connectNeon();
  await truncateAll();
  lobby.stop();
  resetLoginThrottle();
});

afterAll(async () => {
  lobby.stop();
  await closeDb();
});

describe("sign up", () => {
  it("creates a player with a readable id and a token", async () => {
    const p = await signUp("Nicholas");
    expect(p.playerId).toMatch(/^P-\d{2}-\d{4}-0001$/);
    const me = await request(app).get("/api/auth/me").set(auth(p.token));
    expect(me.body.save.username).toBe("Nicholas");
  });

  it("keeps the Santa look chosen at sign-up, and lets the player change it", async () => {
    const look = { coat: "#1D3A78", hat: "#1d3a78", pants: "#1d3a78", trim: "#9fd3ff", boots: "#2b2f3a", beard: "#d8d2c6", skin: "#8d5634", eyes: "not-a-colour" };
    const res = await request(app).post("/api/auth/sign-up").send({ username: "Frosty", password: "snowflake1", look });
    expect(res.status).toBe(201);
    // hex is normalised to lowercase; anything malformed falls back to the classic colour
    expect(res.body.save.look).toMatchObject({ coat: "#1d3a78", skin: "#8d5634", eyes: "#4f7ca8" });

    const plain = await signUp("Classic");
    const me = await request(app).get("/api/auth/me").set(auth(plain.token));
    expect(me.body.save.look.coat).toBe("#9e1220");

    const changed = await request(app).patch("/api/auth/look").set(auth(plain.token)).send({ look: { ...me.body.save.look, coat: "#1f5b3a" } });
    expect(changed.status).toBe(200);
    expect(changed.body.save.look.coat).toBe("#1f5b3a");
    expect((await request(app).patch("/api/auth/look").set(auth(plain.token)).send({})).status).toBe(400);
    expect((await request(app).patch("/api/auth/look").send({ look: {} })).status).toBe(401);
  });

  it("keeps usernames unique ignoring case, and validates them", async () => {
    await signUp("Comet_Fan");
    const pw = { password: "snowflake1" };
    expect((await request(app).post("/api/auth/sign-up").send({ username: "comet_fan", ...pw })).status).toBe(409);
    expect((await request(app).post("/api/auth/sign-up").send({ username: "no spaces!", ...pw })).status).toBe(400);
    expect((await request(app).post("/api/auth/sign-up").send({ username: "ab", ...pw })).status).toBe(400);
    expect((await request(app).post("/api/auth/sign-up").send({ username: "NoPassword" })).status).toBe(400);
    expect((await request(app).post("/api/auth/sign-up").send({ username: "ShortPw", password: "abc" })).status).toBe(400);
    const check = await request(app).get("/api/auth/username/COMET_FAN");
    expect(check.body.available).toBe(false);
  });

  it("logs in with the right password (any case of the name), never leaks the hash", async () => {
    const p = await signUp("Prancer");
    const ok = await request(app).post("/api/auth/login").send({ username: "prancer", password: "snowflake1" });
    expect(ok.status).toBe(200);
    expect(ok.body.save.player_id).toBe(p.playerId);
    expect(JSON.stringify(ok.body)).not.toContain("password");
    const bad = await request(app).post("/api/auth/login").send({ username: "Prancer", password: "wrong-one" });
    expect(bad.status).toBe(401);
    const nobody = await request(app).post("/api/auth/login").send({ username: "Ghost", password: "whatever1" });
    expect(nobody.status).toBe(401);
    expect(nobody.body.message).toBe(bad.body.message);
  });

  it("throttles repeated wrong passwords", async () => {
    await signUp("Vixen");
    for (let i = 0; i < 8; i++) await request(app).post("/api/auth/login").send({ username: "Vixen", password: "nope-nope" });
    const locked = await request(app).post("/api/auth/login").send({ username: "Vixen", password: "snowflake1" });
    expect(locked.status).toBe(429);
  });

  it("rejects requests without a valid token", async () => {
    expect((await request(app).get("/api/auth/me")).status).toBe(401);
    expect((await request(app).get("/api/auth/me").set(auth("nope"))).status).toBe(401);
  });
});

describe("lobby", () => {
  it("admits five, queues the sixth, and promotes when someone leaves", () => {
    const sent = new Map<string, ServerMessage[]>();
    const fake = (name: string) =>
      ({
        readyState: 1,
        send: (raw: string) => sent.set(name, [...(sent.get(name) ?? []), JSON.parse(raw)]),
        close: () => undefined,
      }) as unknown as WebSocket;
    const sockets = Array.from({ length: 6 }, (_, i) => fake(`p${i}`));
    sockets.forEach((s, i) => lobby.connect({ player_id: `P-${i}`, username: `p${i}` }, s));
    expect(lobby.playingCount()).toBe(5);
    expect(lobby.queuePosition("P-5")).toBe(1);
    expect(sent.get("p5")?.[0]).toMatchObject({ t: "welcome", status: "queued", position: 1 });

    lobby.leave("P-0");
    expect(lobby.isPlaying("P-5")).toBe(true);
    expect(sent.get("p5")?.some((m) => m.t === "admitted")).toBe(true);
  });

  it("the newest connection of the same account wins", () => {
    const msgs: ServerMessage[] = [];
    const a = { readyState: 1, send: (r: string) => msgs.push(JSON.parse(r)), close: () => undefined } as unknown as WebSocket;
    const b = { readyState: 1, send: () => undefined, close: () => undefined } as unknown as WebSocket;
    lobby.connect({ player_id: "P-x", username: "x" }, a);
    lobby.connect({ player_id: "P-x", username: "x" }, b);
    expect(msgs.some((m) => m.t === "kicked" && m.reason === "elsewhere")).toBe(true);
    expect(lobby.playingCount()).toBe(1);
  });

  it("blocks gameplay for players who are not in the world", async () => {
    const p = await signUp("Waiting");
    const res = await request(app).get("/api/player/progress").set(auth(p.token));
    expect(res.status).toBe(409);
  });
});

describe("realtime socket", () => {
  let server: Server;
  afterAll(() => server?.close());

  it("welcomes a signed-up player over /ws", async () => {
    const p = await signUp("Socketeer");
    server = createServer(app);
    attachRealtime(server);
    await new Promise<void>((r) => server.listen(0, r));
    const port = (server.address() as AddressInfo).port;
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`);
    const welcome = await new Promise<ServerMessage>((resolve, reject) => {
      ws.on("open", () => ws.send(JSON.stringify({ t: "hello", token: p.token })));
      ws.on("message", (raw) => resolve(JSON.parse(String(raw))));
      ws.on("error", reject);
    });
    expect(welcome).toMatchObject({ t: "welcome", status: "playing", you: { username: "Socketeer" } });
    ws.close();
  });
});

describe("missions", () => {
  it("are repeatable: turning one in fills the sack and respawns its items", async () => {
    const p = await signUp("Helper");
    lobby.admitForTest({ player_id: p.playerId, username: p.username });
    const quest = world.quests[0];
    const spawns = world.spawns.filter((s) => s.item_id === quest.item_id).slice(0, quest.required);

    for (let round = 1; round <= 2; round++) {
      expect((await request(app).post(`/api/player/quests/${quest.quest_id}/accept`).set(auth(p.token))).status).toBe(200);
      for (const s of spawns) {
        const r = await request(app).post(`/api/player/collect/${s.spawn_id}`).set(auth(p.token)).send({ x: s.x, z: s.z });
        expect(r.status, JSON.stringify(r.body)).toBe(200);
      }
      const done = await request(app).post(`/api/player/quests/${quest.quest_id}/turn-in`).set(auth(p.token));
      expect(done.status).toBe(200);
      expect(done.body.save.gifts).toBe(quest.reward_gifts * round);
      expect(done.body.save.completions[quest.quest_id]).toBe(round);
      expect(done.body.save.collected_spawns).not.toContain(spawns[0].spawn_id);
    }
  });

  it("rejects pickups from far away", async () => {
    const p = await signUp("FarAway");
    lobby.admitForTest({ player_id: p.playerId, username: p.username });
    const s = world.spawns[0];
    const r = await request(app).post(`/api/player/collect/${s.spawn_id}`).set(auth(p.token)).send({ x: 0, z: 0 });
    expect(r.status).toBe(409);
  });
});

describe("city deliveries", () => {
  async function playerWithGifts(name: string) {
    const p = await signUp(name);
    lobby.admitForTest({ player_id: p.playerId, username: p.username });
    const quest = world.quests[0];
    await request(app).post(`/api/player/quests/${quest.quest_id}/accept`).set(auth(p.token));
    for (const s of world.spawns.filter((x) => x.item_id === quest.item_id).slice(0, quest.required)) {
      await request(app).post(`/api/player/collect/${s.spawn_id}`).set(auth(p.token)).send({ x: s.x, z: s.z });
    }
    await request(app).post(`/api/player/quests/${quest.quest_id}/turn-in`).set(auth(p.token));
    return p;
  }

  it("needs gifts to take off", async () => {
    const p = await signUp("Empty");
    lobby.admitForTest({ player_id: p.playerId, username: p.username });
    expect((await request(app).post("/api/city/runs").set(auth(p.token))).status).toBe(409);
  });

  it("delivers down chimneys, refuses repeats and far drops, returns leftovers, ranks the player", async () => {
    const p = await playerWithGifts("Deliverer");
    const start = await request(app).post("/api/city/runs").set(auth(p.token));
    expect(start.status).toBe(201);
    const run = start.body.run;
    expect(start.body.save.gifts).toBe(0);

    const t = Date.now() / 1000;
    const asleep = city.houses.filter((h) => !kidsAwake(h, t) && !kidsAwake(h, t - 1) && !kidsAwake(h, t + 3));
    const [h1] = asleep;
    const at = (h: typeof h1) => ({ house_id: h.house_id, x: h.chimney.x, y: h.chimney.top + 1, z: h.chimney.z });

    const far = await request(app).post(`/api/city/runs/${run.run_id}/deliveries`).set(auth(p.token)).send({ ...at(h1), x: h1.chimney.x + 30 });
    expect(far.status).toBe(409);

    const ok = await request(app).post(`/api/city/runs/${run.run_id}/deliveries`).set(auth(p.token)).send(at(h1));
    expect(ok.body.result).toBe("delivered");

    const again = await request(app).post(`/api/city/runs/${run.run_id}/deliveries`).set(auth(p.token)).send(at(h1));
    expect(again.status).toBe(409);

    const end = await request(app).post(`/api/city/runs/${run.run_id}/end`).set(auth(p.token));
    expect(end.body.returned).toBe(run.gifts_taken - 1);
    expect(end.body.save.gifts).toBe(run.gifts_taken - 1);
    expect(end.body.save.total_delivered).toBe(1);

    const board = await request(app).get("/api/city/leaderboard");
    expect(board.body.leaderboard[0]).toMatchObject({ rank: 1, username: "Deliverer", total_delivered: 1, best_run: 1 });
  });

  it("three busts end the night and the remaining gifts are lost", async () => {
    const p = await playerWithGifts("Unlucky");
    const run = (await request(app).post("/api/city/runs").set(auth(p.token))).body.run;
    for (let i = 0; i < 3; i++) {
      await request(app).post(`/api/city/runs/${run.run_id}/busted`).set(auth(p.token));
      // the server only counts one bust per 2 s; skip the wait by clearing the stamp
      const { query } = await import("../config/db.js");
      await query("UPDATE city_runs SET last_busted_at = NULL WHERE run_id = $1", [run.run_id]);
    }
    const end = await request(app).post(`/api/city/runs/${run.run_id}/end`).set(auth(p.token));
    expect(end.body.run.status).toBe("busted");
    expect(end.body.save.gifts).toBe(0);
  });
});

describe("shared world", () => {
  const fake = (inbox: ServerMessage[]) =>
    ({ readyState: 1, send: (raw: string) => inbox.push(JSON.parse(raw)), close: () => undefined }) as unknown as WebSocket;

  it("sends the shared world on join, and a door opened by one player is open for everyone", () => {
    const a: ServerMessage[] = [];
    const b: ServerMessage[] = [];
    const sa = fake(a);
    lobby.connect({ player_id: "P-a", username: "a" }, sa);
    lobby.connect({ player_id: "P-b", username: "b" }, fake(b));
    expect(b.find((m) => m.t === "world")).toMatchObject({ doors: [], taken: [], chimneys: [] });

    const cottage = world.landmarks.find((l) => l.type === "cottage")!;
    lobby.setDoor(sa, cottage.landmark_id, true);
    lobby.setDoor(sa, "L-NOT-A-COTTAGE", true);
    const last = b.filter((m) => m.t === "world").at(-1);
    expect(last).toMatchObject({ doors: [cottage.landmark_id] });
  });

  it("an item one player picks up is gone for the others until it grows back", async () => {
    const one = await signUp("Quick");
    const two = await signUp("Slow");
    lobby.admitForTest({ player_id: one.playerId, username: one.username });
    lobby.admitForTest({ player_id: two.playerId, username: two.username });
    const s = world.spawns[0];
    expect((await request(app).post(`/api/player/collect/${s.spawn_id}`).set(auth(one.token)).send({ x: s.x, z: s.z })).status).toBe(200);
    expect(lobby.sharedWorld().taken).toContain(s.spawn_id);
    const late = await request(app).post(`/api/player/collect/${s.spawn_id}`).set(auth(two.token)).send({ x: s.x, z: s.z });
    expect(late.status).toBe(409);
  });

  it("a chimney delivered by one Santa is done for every Santa that night", async () => {
    const quest = world.quests[0];
    const giftsFor = async (name: string) => {
      const p = await signUp(name);
      lobby.admitForTest({ player_id: p.playerId, username: p.username });
      await request(app).post(`/api/player/quests/${quest.quest_id}/accept`).set(auth(p.token));
      for (const s of world.spawns.filter((x) => x.item_id === quest.item_id).slice(0, quest.required)) {
        await request(app).post(`/api/player/collect/${s.spawn_id}`).set(auth(p.token)).send({ x: s.x, z: s.z });
      }
      await request(app).post(`/api/player/quests/${quest.quest_id}/turn-in`).set(auth(p.token));
      return p;
    };
    const one = await giftsFor("First");
    const two = await giftsFor("Second");
    const r1 = (await request(app).post("/api/city/runs").set(auth(one.token))).body.run;
    const r2 = (await request(app).post("/api/city/runs").set(auth(two.token))).body.run;
    const t = Date.now() / 1000;
    const h = city.houses.find((x) => !kidsAwake(x, t) && !kidsAwake(x, t - 1) && !kidsAwake(x, t + 3))!;
    const at = { house_id: h.house_id, x: h.chimney.x, y: h.chimney.top + 1, z: h.chimney.z };
    expect((await request(app).post(`/api/city/runs/${r1.run_id}/deliveries`).set(auth(one.token)).send(at)).body.result).toBe("delivered");
    expect(lobby.sharedWorld().chimneys).toContain(h.house_id);
    const second = await request(app).post(`/api/city/runs/${r2.run_id}/deliveries`).set(auth(two.token)).send(at);
    expect(second.status).toBe(409);
  });
});
