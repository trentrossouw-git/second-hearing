const RATE = 32000;
const LENGTH = 6;

let context: AudioContext | null = null;
let hall: AudioBuffer | null = null;
let playing: AudioBufferSourceNode | null = null;

/** Two channels of a few dozen people clapping: lots of short bursts of noise, each at its own pace and pitch. */
export function clapping(random: () => number = Math.random): [Float32Array, Float32Array] {
  const out: [Float32Array, Float32Array] = [new Float32Array(RATE * LENGTH), new Float32Array(RATE * LENGTH)];
  for (let who = 0; who < 70; who++) {
    const gap = 0.19 + random() * 0.13;
    const pitch = 700 + random() * 1100;
    const pan = random();
    const loud = 0.25 + random() ** 2 * 0.75;
    const stopAt = LENGTH - 0.3 - random() * 2.6;
    for (let t = random() * 0.9; t < stopAt; t += gap * (0.9 + random() * 0.2)) {
      const tail = Math.min(1, (stopAt - t) / 1.2);
      // A resonator rung by noise: the hollow of two hands.
      const r = 0.965 - random() * 0.03;
      const k = 2 * r * Math.cos((2 * Math.PI * pitch * (0.94 + random() * 0.12)) / RATE);
      let a = 0;
      let b = 0;
      const from = Math.floor(t * RATE);
      for (let i = 0; i < 1400 && from + i < out[0].length; i++) {
        const noise = (random() * 2 - 1) * Math.exp(-i / 110);
        const v = noise + k * a - r * r * b;
        b = a;
        a = v;
        const s = (v + noise * 7) * loud * tail * Math.min(1, i / 12);
        out[0][from + i]! += s * (1 - pan * 0.8);
        out[1][from + i]! += s * (0.2 + pan * 0.8);
      }
    }
  }
  const peak = out.reduce((m, side) => side.reduce((n, v) => Math.max(n, Math.abs(v)), m), 0);
  for (const side of out) for (let i = 0; i < side.length; i++) side[i]! /= peak;
  return out;
}

export function applaud(): void {
  try {
    context ??= new AudioContext();
    void context.resume();
    if (!hall) {
      hall = context.createBuffer(2, RATE * LENGTH, RATE);
      clapping().forEach((side, i) => hall!.getChannelData(i).set(side));
    }
    hush();
    playing = context.createBufferSource();
    playing.buffer = hall;
    const volume = context.createGain();
    volume.gain.value = 0.55;
    playing.connect(volume).connect(context.destination);
    playing.start();
  } catch {
    /* they can still bow */
  }
}

export function hush(): void {
  playing?.stop();
  playing = null;
}
