/** The Timeline's stage. Drawn by orchestra.js, which is plain geometry and has no types of its own. */
export type Player = 'violin' | 'flute' | 'harp' | 'clarinet' | 'cello' | 'trombone' | 'bass' | 'timpani';

export interface Orchestra {
  bpm: number;
  playing: boolean;
  locked: boolean;
  /** Where the conductor is: how many placed players are to the left. Null between turns. */
  gap: number | null;
  clear(): void;
  seat(player: Player, year: string, title: string): void;
  enter(player: Player): void;
  walkTo(gap: number): Promise<void>;
  settle(year: string, title: string, wrong: boolean): void;
  run(on: boolean): void;
}

export const orchestra: {
  (stage: Element): Orchestra;
  players: Player[];
};
