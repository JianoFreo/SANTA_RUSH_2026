import type { Save } from "../../../../interface/Save";
import type { Landmark, World } from "../../../../interface/World";
import { heightAt } from "../../../../utils/terrain";
import { cottageBase } from "../../../../utils/cottages";
import { Culled } from "../streaming";
import Workshop from "./Landmarks/Workshop";
import ChristmasTree from "./Landmarks/ChristmasTree";
import Station from "./Landmarks/Station";
import Cottage from "./Landmarks/Cottage";
import Stable from "./Landmarks/Stable";
import Sleigh from "./Landmarks/Sleigh";
import { FrozenLake, IceCave, LumberCamp, Signpost } from "./Landmarks/Outskirts";

interface Props {
  world: World;
  save: Save | null;
  /** Hide the parked sleigh: this player is flying it. */
  sleighTaken: boolean;
}

/** Board angle (local to the post, which is rotated by PI) that points from (9, 26) at a target. */
const fromPlazaSign = (x: number, z: number) => Math.atan2(x - 9, z - 26) - Math.PI;

const SIGNS: Record<string, Array<{ text: string; angle: number }>> = {
  "L-SIGN-PLAZA": [
    { text: "WORKSHOP", angle: fromPlazaSign(0, -40) },
    { text: "GLIMMER LAKE", angle: fromPlazaSign(-70, 50) },
    { text: "STABLE", angle: fromPlazaSign(54, 6) },
    { text: "RIBBON HILLS", angle: fromPlazaSign(78, 96) },
  ],
  "L-OVERLOOK": [{ text: "NORTH OVERLOOK", angle: 0 }],
};

export default function Landmarks({ world, save, sleighTaken }: Props) {
  const done = (questId: string | null | undefined) => !!questId && save?.quests[questId] === "done";
  const questOfStation = (stationId: string) =>
    world.quests.find((q) => world.villagers.find((v) => v.villager_id === q.giver_id)?.station_id === stationId);
  const sackFill = save ? Math.min(1, save.gifts / world.gifts_goal) : 0;

  const render = (l: Landmark) => {
    switch (l.type) {
      case "workshop":
        return <Workshop />;
      case "christmas-tree":
        return <ChristmasTree trainDone={done("Q-TRAIN")} />;
      case "station": {
        const quest = questOfStation(l.landmark_id);
        return <Station variant={l.variant ?? "carpentry"} done={done(quest?.quest_id)} toys={quest?.reward_gifts ?? 0} />;
      }
      case "cottage":
        return <Cottage landmark={l} roof={l.variant} scale={l.size ?? 1} />;
      case "stable":
        return <Stable />;
      case "lumber-camp":
        return <LumberCamp />;
      case "ice-cave":
        return <IceCave />;
      case "signpost":
        return <Signpost boards={SIGNS[l.landmark_id] ?? [{ text: l.name.toUpperCase(), angle: 0 }]} />;
      case "frozen-lake":
        return <FrozenLake radius={l.size ?? 24} />;
      default:
        return null;
    }
  };

  return (
    <group>
      {world.landmarks.map((l) => {
        if (l.type === "sleigh") {
          return (
            <Sleigh
              key={l.landmark_id}
              parked={{ x: l.x, y: heightAt(l.x, l.z), z: l.z, rotation: l.rotation }}
              lanterns={done("Q-CARROTS")}
              sackFill={sackFill}
              taken={sleighTaken}
            />
          );
        }
        // cottages sit on their highest footprint point, so the snow never pokes through the floor
        const y = l.type === "frozen-lake" ? 0 : l.type === "cottage" ? cottageBase(l) : heightAt(l.x, l.z);
        // the lake and the workshop are big: give them a wider reach before they drop out
        const radius = l.type === "frozen-lake" ? (l.size ?? 24) + 4 : l.type === "workshop" ? 30 : 20;
        return (
          <Culled key={l.landmark_id} radius={radius} position={[l.x, y, l.z]} rotation={[0, l.rotation, 0]}>
            {render(l)}
          </Culled>
        );
      })}
    </group>
  );
}
