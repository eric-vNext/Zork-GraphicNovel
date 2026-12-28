import { useState } from 'react';
import { motion } from 'framer-motion';
import { useStore } from './state/store';
import { GameScreen } from './components/GameScreen';
import { SaveLoadModal } from './components/SaveLoadModal';
import { CaseView } from './components/CaseView';
import { OfflineModal } from './components/OfflineModal';
import { GAMES } from './data/games';

const REDUCED_MOTION = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Slow desaturate-and-settle entrance for the death/victory screens, instead
// of a hard cut — the moment deserves more weight than an instant screen swap.
function TheatricalBg({ src }: { src: string }) {
  if (REDUCED_MOTION) return <img className="bg" src={src} alt="" />;
  return (
    <motion.img
      className="bg"
      src={src}
      alt=""
      initial={{ opacity: 0, scale: 1.12, filter: 'grayscale(1) brightness(0.5)' }}
      animate={{ opacity: 0.85, scale: 1, filter: 'grayscale(0) brightness(1)' }}
      transition={{ duration: 2.2, ease: 'easeOut' }}
    />
  );
}

// Content (headline, buttons) settles in a beat after the background starts
// resolving, rather than sitting there instantly while the image is still mid-fade.
function TheatricalContent({ children }: { children: React.ReactNode }) {
  if (REDUCED_MOTION) return <div className="content">{children}</div>;
  return (
    <motion.div
      className="content"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.9, delay: 0.5, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
}

export default function App() {
  const screen = useStore((s) => s.screen);
  const slotsOpen = useStore((s) => s.slotsOpen);
  const [help, setHelp] = useState(false);
  const [offline, setOffline] = useState(false);
  return (
    <div className="app">
      {screen === 'play' && <GameScreen onHelp={() => setHelp(true)} />}
      {screen === 'title' && <TitleScreen onHelp={() => setHelp(true)} onOffline={() => setOffline(true)} />}
      {screen === 'death' && <DeathScreen />}
      {screen === 'victory' && <VictoryScreen />}
      {help && <HelpModal onClose={() => setHelp(false)} />}
      {offline && <OfflineModal onClose={() => setOffline(false)} />}
      {slotsOpen && <SaveLoadModal />}
      <CaseView />
    </div>
  );
}

function TitleScreen({ onHelp, onOffline }: { onHelp: () => void; onOffline: () => void }) {
  const begin = useStore((s) => s.begin);
  const openSlots = useStore((s) => s.openSlots);
  const chosen = useStore((s) => s.chosenGame);
  const chooseGame = useStore((s) => s.chooseGame);
  const art = GAMES[chosen]?.presentation.titleArt ?? 'ui/title-screen';

  return (
    <div className="screen">
      <img className="bg" src={`./art/${art}.webp`} alt="" key={art} />
      <div className="content">
        <img className="logo" src="./art/ui/logotype.webp" alt="ZORK" />
        <h2>{GAMES[chosen]?.subtitle}<br />— Graphic Novel Edition —</h2>
        <div className="games">
          {([1, 2, 3] as const).map((n) => {
            const def = GAMES[n]!;
            return (
              <button
                key={n}
                className={`game-card${n === chosen ? ' chosen' : ''}`}
                disabled={!def.playable}
                aria-pressed={n === chosen}
                onClick={() => chooseGame(n)}
              >
                <span className="game-title">{def.title}</span>
                <span className="game-sub">{def.playable ? def.subtitle : 'not yet illustrated'}</span>
              </button>
            );
          })}
        </div>
        <div className="btns">
          <button onClick={begin}>New Game</button>
          <button onClick={() => openSlots('load')}>Restore</button>
          <button onClick={onHelp}>How to Play</button>
          <button onClick={onOffline}>Play Offline</button>
        </div>
        <p className="fine">
          A parser-first illustrated port of the Infocom classics, built from the
          open-source historical ZIL releases. Type commands — or tap the compass and chips.
          All artwork and audio are original.
        </p>
      </div>
    </div>
  );
}

function DeathScreen() {
  const restartGame = useStore((s) => s.restartGame);
  const openSlots = useStore((s) => s.openSlots);
  const score = useStore((s) => s.score);
  const moves = useStore((s) => s.moves);
  const art = useStore((s) => GAMES[s.game.s.game]?.presentation.deathArt) ?? 'ui/death-screen';
  return (
    <div className="screen">
      <TheatricalBg src={`./art/${art}.webp`} />
      <TheatricalContent>
        <h2>Your adventuring days are over.<br />Score: {score} in {moves} moves.</h2>
        <div className="btns">
          <button onClick={restartGame}>Restart</button>
          <button onClick={() => openSlots('load')}>Restore</button>
        </div>
      </TheatricalContent>
    </div>
  );
}

function VictoryScreen() {
  const restartGame = useStore((s) => s.restartGame);
  const score = useStore((s) => s.score);
  const moves = useStore((s) => s.moves);
  const played = useStore((s) => s.game.s.game);
  const art = GAMES[played]?.presentation.victoryArt ?? 'ui/victory-screen';
  // Each game hands you on to the next one.
  const coda = played === 1
    ? 'The Great Underground Empire awaits your return... in Zork II.'
    : played === 2
      ? 'The Wizard is undone, but the final challenge awaits... in Zork III.'
      : 'The Dungeon Master has met his match.';
  return (
    <div className="screen">
      <TheatricalBg src={`./art/${art}.webp`} />
      <TheatricalContent>
        <img className="logo" src="./art/ui/logotype.webp" alt="ZORK" />
        <h2>
          {score} points in {moves} moves.<br />
          {coda}
        </h2>
        <div className="btns">
          <button onClick={restartGame}>Play Again</button>
        </div>
      </TheatricalContent>
    </div>
  );
}

function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-wrap" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>How to Play</h3>
        <p>
          Zork is a classic parser adventure: type what you want to do, in plain imperative
          English, then press Enter.
        </p>
        <p>
          <code>open mailbox</code> · <code>go north</code> (or <code>n</code>) ·{' '}
          <code>take lamp</code> · <code>turn on lamp</code> · <code>attack troll with sword</code> ·{' '}
          <code>put painting in case</code> · <code>take all</code>
        </p>
        <p>
          Shortcuts: <code>l</code> look · <code>x</code> examine · <code>i</code> inventory ·{' '}
          <code>z</code> wait · <code>g</code> again · <code>↑</code>/<code>↓</code> command history.
        </p>
        <p>
          System: <code>score</code> · <code>diagnose</code> · <code>save</code> ·{' '}
          <code>restore</code> · <code>verbose</code> / <code>brief</code>.
        </p>
        <p>
          On touch screens, the compass and quick-command chips let you play many turns without
          the keyboard. When the game asks a clarifying question ("Which nail do you mean...?"),
          answer chips appear above the input.
        </p>
        <p>
          Stuck? Type <code>hint</code> in any room to find out what to do next, or which way to go.
          Ask again for a plainer hint, ending with the exact commands; <code>different hint</code>{' '}
          suggests something else.
          Hints cost no moves and no points.
        </p>
        <p style={{ fontStyle: 'italic' }}>
          Advice: the house holds tools and a trophy case. It is dark down there — carry light,
          or you will be eaten by a grue. The thief is not your friend. Save often.
        </p>
        <div className="btns" style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button className="modal-close" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}
