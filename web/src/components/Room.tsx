import { useEffect, useRef } from 'react';
import still from '../assets/img/room.webp';
import { usePlayer } from '../lib/player';
import { startRoom, type Room as Scene } from '../lib/room';

let current: Scene | null = null;
/** Makes the gramophone jump, as the notes come out. */
export const blow = () => current?.blow();

/** The room behind the curtain on the home page. Without WebGL it's a still picture. */
export function Room() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene | null>(null);
  const showing = usePlayer((s) => s.layout === 'hero');
  useEffect(() => {
    if (!showing || !canvas.current) return;
    scene.current ??= startRoom(canvas.current);
    const now = (current = scene.current);
    if (!now) canvas.current.style.display = 'none';
    now?.run(true);
    return () => now?.run(false);
  }, [showing]);
  return (
    <div id="room" style={{ backgroundImage: `url(${still})` }}>
      <canvas ref={canvas} role="img" aria-label="Someone in an armchair, listening to a gramophone" />
    </div>
  );
}
