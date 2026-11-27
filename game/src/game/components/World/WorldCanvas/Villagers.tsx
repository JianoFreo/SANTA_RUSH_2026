import type { RefObject } from "react";
import type { Runtime } from "../../../../interface/Game";
import type { Save } from "../../../../interface/Save";
import type { World } from "../../../../interface/World";
import type { ColliderGrid } from "../../../../utils/collision";
import { questFor, questPhase } from "../../../dialogue";
import VillagerAgent from "./Villagers/VillagerAgent";

interface Props {
  world: World;
  save: Save | null;
  runtime: RefObject<Runtime>;
  grid: ColliderGrid;
  talkingTo: string | null;
}

export default function Villagers({ world, save, runtime, grid, talkingTo }: Props) {
  return (
    <group>
      {world.villagers.map((v, i) => {
        const station = v.station_id ? world.landmarks.find((l) => l.landmark_id === v.station_id) : undefined;
        return (
          <VillagerAgent
            key={v.villager_id}
            villager={v}
            index={i}
            station={station ? { x: station.x, z: station.z } : null}
            phase={questPhase(questFor(world, v), save)}
            runtime={runtime}
            grid={grid}
            talking={talkingTo === v.villager_id}
          />
        );
      })}
    </group>
  );
}
