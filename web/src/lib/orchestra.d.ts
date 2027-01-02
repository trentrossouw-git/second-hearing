/** The stage for Timeline and Odd one out. Drawn by orchestra.js, which is plain geometry and has no types of its own. */
export type Player =
  | 'violin' | 'flute' | 'harp' | 'clarinet' | 'cello' | 'trombone' | 'bass' | 'timpani' | 'piano' | 'horn'; // prettier-ignore

export interface Orchestra {
  bpm: number;
  playing: boolean;
  locked: boolean;
  /** Timeline: where the conductor is, as how many placed players are to the left. Null between turns. */
  gap: number | null;
  /** Called when someone taps a player: their place in the line, or -1 for the newcomer. */
  ontap: ((place: number) => void) | null;
  clear(): void;
  /** Puts the light on a player. */
  hear(place: number): void;
  /** Lights the back of the stage, or puts that light out. */
  mood(colour: string | null): void;
  bow(): void;
  run(on: boolean): void;

  // Timeline
  seat(player: Player, year: string, title: string): void;
  enter(player: Player): void;
  walkTo(gap: number): Promise<void>;
  settle(year: string, title: string, wrong: boolean): void;

  // Odd one out
  gather(players: Player[]): void;
  label(place: number, heading: string, detail?: string, wrong?: boolean): void;
  /** Keeps these players lit. */
  shine(places: number[]): void;
}

export const orchestra: {
  (stage: Element): Orchestra;
  players: Player[];
};
