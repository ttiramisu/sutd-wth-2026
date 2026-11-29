// ============================================================
// HOMUNCULUS — APP SHELL
// ============================================================
// Screens: menu → mirror / learn / flow(select → play) / studio /
// leaderboard / options. One serial provider above them all, so
// plugging the body in once keeps it plugged in everywhere.

import { useState } from 'react';
import { SerialProvider, useSerial } from './components/hooks/SerialContext.jsx';
import ErrorBoundary from './components/shared/ErrorBoundary.jsx';
import StatusRail from './components/shared/StatusRail.jsx';
import MainScreen from './components/screens/MainScreen.jsx';
import MirrorScreen from './components/screens/MirrorScreen.jsx';
import LearnScreen from './components/screens/LearnScreen.jsx';
import SelectScreen from './components/screens/SelectScreen.jsx';
import FlowScreen from './components/screens/FlowScreen.jsx';
import StudioScreen from './components/screens/StudioScreen.jsx';
import VoiceScreen from './components/screens/VoiceScreen.jsx';
import LeaderboardScreen from './components/screens/LeaderboardScreen.jsx';
import OptionsScreen from './components/screens/OptionsScreen.jsx';

function Shell() {
  const serial = useSerial();
  const [screen, setScreen] = useState('menu');
  const [routine, setRoutine] = useState(null);

  const go = (next) => setScreen(next);
  const exit = () => setScreen('menu');

  let body;
  switch (screen) {
    case 'mirror':
      body = <MirrorScreen onExit={exit} />;
      break;
    case 'learn':
      body = <LearnScreen onExit={exit} />;
      break;
    case 'select':
      body = (
        <SelectScreen
          onExit={exit}
          onPick={(r) => {
            setRoutine(r);
            setScreen('flow');
          }}
        />
      );
      break;
    case 'flow':
      body = routine ? (
        <FlowScreen
          routine={routine}
          onExit={() => setScreen('select')}
          onDone={() => setScreen('leaderboard')}
        />
      ) : (
        <SelectScreen
          onExit={exit}
          onPick={(r) => {
            setRoutine(r);
            setScreen('flow');
          }}
        />
      );
      break;
    case 'studio':
      body = <StudioScreen onExit={exit} />;
      break;
    case 'voice':
      body = <VoiceScreen onExit={exit} />;
      break;
    case 'leaderboard':
      body = <LeaderboardScreen onExit={exit} />;
      break;
    case 'options':
      body = <OptionsScreen onExit={exit} />;
      break;
    default:
      body = <MainScreen onNavigate={go} />;
  }

  return (
    <div className="app-shell">
      <ErrorBoundary key={screen}>{body}</ErrorBoundary>
      <StatusRail
        serialStatus={serial.status}
        deviceInfo={serial.deviceInfo}
        onConnect={serial.connect}
        onDisconnect={serial.disconnect}
      />
    </div>
  );
}

export default function App() {
  return (
    <SerialProvider>
      <Shell />
    </SerialProvider>
  );
}
