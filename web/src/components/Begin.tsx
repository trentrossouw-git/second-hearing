import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { slideTo, spout } from '../lib/notes';
import { warmUp } from '../lib/player';
import { frame, GRAMOPHONE, HORN } from '../lib/room';
import { blow } from './Room';

interface Place {
  button: CSSProperties;
  arrow: string;
  tip: string;
}

/** Loose enough to look like it was drawn by hand: along to the gramophone with a loop on the way, or down to it from above. */
function drawArrow(ax: number, ay: number, bx: number, by: number, below: boolean): Pick<Place, 'arrow' | 'tip'> {
  const n = (v: number) => v.toFixed(1);
  if (below) {
    return {
      arrow: `M${n(ax)} ${n(ay)}C${n(ax + 9)} ${n(ay + 20)} ${n(ax + 30)} ${n(ay + 22)} ${n(ax + 27)} ${n(ay + 42)}C${n(ax + 24)} ${n(by - 16)} ${n(bx + 26)} ${n(by - 5)} ${n(bx)} ${n(by)}`,
      tip: `M${n(bx + 13)} ${n(by - 12)}L${n(bx)} ${n(by)}L${n(bx + 15)} ${n(by + 8)}`,
    };
  }
  const w = bx - ax;
  const mx = ax + w * 0.44;
  const my = ay + 20;
  return {
    arrow:
      `M${n(ax)} ${n(ay)}C${n(ax + w * 0.14)} ${n(ay + 3)} ${n(mx - w * 0.12)} ${n(my + 10)} ${n(mx + 8)} ${n(my)}` +
      `C${n(mx + 32)} ${n(my - 12)} ${n(mx + 24)} ${n(my - 42)} ${n(mx + 4)} ${n(my - 37)}C${n(mx - 17)} ${n(my - 31)} ${n(mx - 8)} ${n(my + 3)} ${n(mx + 20)} ${n(my + 9)}` +
      `C${n(mx + w * 0.22)} ${n(my + 19)} ${n(bx - w * 0.16)} ${n(by + 14)} ${n(bx)} ${n(by)}`,
    tip: `M${n(bx - 17)} ${n(by - 6)}L${n(bx)} ${n(by)}L${n(bx - 9)} ${n(by + 15)}`,
  };
}

/** The name on the wall, and the gramophone to press. */
export function Begin() {
  const el = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLParagraphElement>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const [going, setGoing] = useState(false);

  useLayoutEffect(() => {
    const fit = () => {
      const box = el.current?.getBoundingClientRect();
      const text = hint.current?.getBoundingClientRect();
      if (!box?.width || !text) return;
      const { k, x, y } = frame(box.width, box.height);
      const { left, top, right, bottom } = GRAMOPHONE;
      const below = text.right - box.left > x + left * k - 60;
      const from = below
        ? ([text.left - box.left + text.width * 0.66, text.bottom - box.top + 5] as const)
        : ([text.right - box.left + 9, text.top - box.top + text.height / 2] as const);
      const to = below ? ([x + 985 * k, y + 385 * k] as const) : ([x + 778 * k, y + 566 * k] as const);
      setPlace({
        button: { left: x + left * k, top: y + top * k, width: (right - left) * k, height: (bottom - top) * k },
        ...drawArrow(...from, ...to, below),
      });
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el.current!);
    watch.observe(hint.current!);
    return () => watch.disconnect();
  }, []);

  const begin = () => {
    if (going) return;
    warmUp();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.location.hash = 'today';
      return;
    }
    setGoing(true);
    const box = el.current!.getBoundingClientRect();
    const { k, x, y } = frame(box.width, box.height);
    blow();
    spout(box.left + x + HORN.x * k, box.top + y + HORN.y * k, HORN.high * k);
    setTimeout(() => slideTo('today'), 950);
  };
  return (
    <div className={going ? 'begin going' : 'begin'} ref={el}>
      <div className="title">
        <h1>
          Second
          <br />
          Hearing
        </h1>
        <p className="hint-text" ref={hint} onClick={begin}>
          <span className="mouse">Click</span>
          <span className="finger">Tap</span> the gramophone to begin
        </p>
      </div>
      <svg className="arrow" aria-hidden>
        <filter id="pencil" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence baseFrequency=".045" numOctaves="2" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="3.2" />
        </filter>
        {place && (
          <g filter="url(#pencil)">
            <path d={place.arrow} pathLength={1} />
            <path d={place.tip} pathLength={1} className="tip" />
          </g>
        )}
      </svg>
      <button className="gramophone" aria-label="Begin" style={place?.button} onClick={begin} />
    </div>
  );
}
