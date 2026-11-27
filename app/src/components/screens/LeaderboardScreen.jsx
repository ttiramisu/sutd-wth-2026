// ============================================================
// HOMUNCULUS — RECALL (leaderboards)
// ============================================================
// What got rehearsed got remembered. Local-only scores, per routine.

import { useState } from 'react';
import TopBar from '../shared/TopBar.jsx';
import { ROUTINES } from '../routines.js';
import { loadScores, clearScores } from '../storage.js';

export default function LeaderboardScreen({ onExit }) {
  const [tab, setTab] = useState(ROUTINES[0].id);
  const [scores, setScores] = useState(() => loadScores(tab));

  const switchTab = (id) => {
    setTab(id);
    setScores(loadScores(id));
  };

  const wipe = () => {
    if (window.confirm('forget every score for this routine?')) {
      clearScores(tab);
      setScores([]);
    }
  };

  return (
    <main className="screen">
      <TopBar title="RECALL" tagline="memory consolidation · the high scores" onBack={onExit} />
      <div className="lb-tabs">
        {ROUTINES.map((routine) => (
          <button
            key={routine.id}
            type="button"
            className={`lb-tab ${tab === routine.id ? 'active' : ''}`}
            onClick={() => switchTab(routine.id)}
          >
            {routine.title}
          </button>
        ))}
      </div>
      <div className="panel lb-panel">
        {scores.length === 0 ? (
          <p className="lb-empty">
            nothing remembered yet — play a FLOW routine and inscribe a result.
          </p>
        ) : (
          <table className="lb-table">
            <thead>
              <tr>
                <th>#</th>
                <th>name</th>
                <th>score</th>
                <th>accuracy</th>
                <th>max combo</th>
                <th>date</th>
              </tr>
            </thead>
            <tbody>
              {scores.map((entry, i) => (
                <tr key={`${entry.name}-${entry.date}-${i}`}>
                  <td>{i + 1}</td>
                  <td className="lb-name">{entry.name}</td>
                  <td className="lb-score">{entry.score}</td>
                  <td>{entry.accuracy}%</td>
                  <td>×{entry.maxCombo}</td>
                  <td>{entry.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {scores.length > 0 && (
          <div className="btn-row">
            <button type="button" className="danger-btn" onClick={wipe}>
              forget this routine&apos;s scores
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
