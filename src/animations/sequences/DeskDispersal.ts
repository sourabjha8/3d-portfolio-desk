import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import type { RegisteredNodeEntry } from '../../engine/ObjectRegistry';
import type { AnimationSequenceContext, AnimationSequenceModule } from '../types';

// Retain RND01's lift-off order and let each overlapping flight settle at its own pace.
// World offsets are in metres. Turns are local to each existing controller pivot.
const STUDY_START = 48;
const STUDY_END = 108;
const FLIGHTS = [
  { name: 'CTRL_MechanicalKeyboard', start: 51, end: 97, lift: 0.055, offset: [-0.12, 0.14, -0.15], turn: [12, -10, -9] },
  { name: 'CTRL_YellowSportsCar', start: 54, end: 100, lift: 0.09, offset: [-0.10, 0.29, -0.12], turn: [10, 22, -16] },
  { name: 'CTRL_PuzzleCube', start: 57, end: 102, lift: 0.10, offset: [0.12, 0.43, 0.02], turn: [30, -24, 35] },
  { name: 'CTRL_VintageRacingCar', start: 58, end: 103, lift: 0.07, offset: [0.12, 0.31, 0.04], turn: [14, -20, 18] },
  { name: 'CTRL_Mouse', start: 61, end: 105, lift: 0.035, offset: [-0.04, 0.18, -0.045], turn: [-12, 21, -12] },
  { name: 'CTRL_TWSChargingCase', start: 64, end: 108, lift: 0.06, offset: [-0.07, 0.23, -0.12], turn: [-12, -18, 12] },
] as const;

interface Flight {
  entry: RegisteredNodeEntry;
  start: number;
  end: number;
  destination: Vector3;
  arc: Vector3;
  rotation: Quaternion;
  amount: number;
}

export class DeskDispersal implements AnimationSequenceModule {
  public readonly id = 'sequence-03-scroll-dispersal';
  public readonly label = 'Sequence 03 — Scroll Object Dispersal';
  public readonly description = 'Staggered, overlapping flights for six desk props with exact reverse playback.';
  public readonly implemented = true;
  private readonly flights: Flight[] = [];

  public setup({ objectRegistry }: AnimationSequenceContext): void {
    this.dispose();
    for (const { name, start, end, lift, offset, turn } of FLIGHTS) {
      const entry = objectRegistry.getEntry(name);
      if (!entry?.isController) continue;

      const { object, restLocal, restWorld } = entry;
      const destination = restWorld.position.clone().add(new Vector3(...offset));
      const arc = restWorld.position.clone().add(new Vector3(0, lift, 0));
      object.parent?.worldToLocal(destination);
      object.parent?.worldToLocal(arc);
      arc.sub(restLocal.position);
      const [x, y, z] = turn.map(MathUtils.degToRad);
      const rotation = restLocal.quaternion.clone().multiply(
        new Quaternion().setFromEuler(new Euler(x, y, z)),
      );
      this.flights.push({ entry, start, end, destination, arc, rotation, amount: 0 });
    }
  }

  public setProgress(progress: number): void {
    const frame = MathUtils.lerp(STUDY_START, STUDY_END, progress);
    for (const flight of this.flights) {
      const amount = MathUtils.clamp((frame - flight.start) / (flight.end - flight.start), 0, 1);
      if (amount === flight.amount) continue;
      flight.amount = amount;

      const { object, restLocal } = flight.entry;
      if (amount === 0) {
        object.position.copy(restLocal.position);
        object.quaternion.copy(restLocal.quaternion);
        continue;
      }
      // Both velocity and acceleration reach zero at the ends of each flight.
      const eased = MathUtils.smootherstep(amount, 0, 1);
      object.position.lerpVectors(restLocal.position, flight.destination, eased)
        .addScaledVector(flight.arc, 4 * eased * (1 - eased));
      object.quaternion.slerpQuaternions(restLocal.quaternion, flight.rotation, eased);
    }
  }

  public dispose(): void {
    this.setProgress(0);
    this.flights.length = 0;
  }
}
