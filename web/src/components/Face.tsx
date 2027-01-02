import { useEffect, useState } from 'react';
import { plain } from '../lib/text';
import { fullName, portrait } from '../lib/wikipedia';

/** A composer's portrait, or their initial if there isn't a reliable one. */
export function Face({ composer }: { composer: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let current = true;
    setSrc('');
    void portrait(composer).then((found) => {
      if (!found || !current) return;
      const img = new Image();
      img.onload = () => current && setSrc(found);
      img.src = found;
    });
    return () => {
      current = false;
    };
  }, [composer]);
  const initial = plain(composer) === 'anonymous' ? '?' : (plain(composer).split(' ').pop()?.charAt(0).toUpperCase() ?? '');
  return (
    <div className="face">{src ? <img src={src} alt={`Portrait of ${fullName(composer)}`} /> : <span>{initial}</span>}</div>
  );
}
