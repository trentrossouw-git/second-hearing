import { useStage } from '../lib/player';

export function NoMusic() {
  useStage('', 'ajar');
  return (
    <>
      <h1 className="huge">
        No
        <br />
        music
      </h1>
      <div className="stack">
        <p>Add a recording first.</p>
        <a className="pill main" href="#pieces">
          Pieces
        </a>
      </div>
    </>
  );
}
