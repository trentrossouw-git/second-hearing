import { useStage } from '../lib/player';

export function GamesPage() {
  useStage('', 'ajar');
  return (
    <>
      <div />
      <div className="games">
        <a href="#timeline">Timeline</a>
        <a href="#buzzer">Buzzer</a>
        <a href="#bingo">Bingo</a>
        <a href="#wildcard">Wildcard</a>
        <a href="#odd">Odd one out</a>
      </div>
    </>
  );
}
