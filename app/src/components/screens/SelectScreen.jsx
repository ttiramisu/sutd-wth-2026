// ============================================================
// HOMUNCULUS — FLOW: ROUTINE SELECT
// ============================================================
// Pick a synthesized track. Each routine is an original WebAudio
// arrangement with a timeline of posture windows; your best local
// score rides along on the card.

import TopBar from '../shared/TopBar.jsx';
import { ROUTINES } from '../routines.js';
import { bestScore } from '../storage.js';

export default function SelectScreen({ onExit, onPick }) {
  return (
    <main className="screen">
      <TopBar title="FLOW" tagline="perform a routine · reward loop engaged" onBack={onExit} />
      <div className="routine-grid">
        {ROUTINES.map((routine) => {
          const best = bestScore(routine.id);
          return (
            <button
              key={routine.id}
              type="button"
              className="routine-card"
              onClick={() => onPick(routine)}
            >
              <h2>{routine.title}</h2>
              <p className="routine-sub">{routine.subtitle}</p>
              <p className="routine-essence">{routine.essence}</p>
              <dl className="routine-meta">
                <div>
                  <dt>tempo</dt>
                  <dd>{routine.bpm} bpm</dd>
                </div>
                <div>
                  <dt>difficulty</dt>
                  <dd>{routine.difficulty}</dd>
                </div>
                <div>
                  <dt>windows</dt>
                  <dd>{routine.timeline.length}</dd>
                </div>
                <div>
                  <dt>best</dt>
                  <dd>{best === null ? '—' : best}</dd>
                </div>
              </dl>
            </button>
          );
        })}
      </div>
    </main>
  );
}
