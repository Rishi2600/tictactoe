// App.tsx
//@ts-nocheck
import { useNakama } from './hooks/useNakama';
import Login from './components/Login';
import Menu from './components/Menu';
import GameBoard from './components/GameBoard';

export default function App() {
  const {
    phase, session, myInfo, opponentInfo, gameState, gameOver,
    error, matchId, login, findMatch, createMatch, joinById,
    makeMove, leaveMatch, setError,
  } = useNakama();

  if (phase === 'login') {
    return <Login onLogin={login} error={error} />;
  }

  if (phase === 'menu') {
    return (
      <Menu
        session={session!}
        onFindMatch={findMatch}
        onCreateMatch={createMatch}
        onJoinById={joinById}
        error={error}
        onDismissError={() => setError(null)}
      />
    );
  }

  return (
    <GameBoard
      gameState={gameState}
      myInfo={myInfo}
      opponentInfo={opponentInfo}
      gameOver={gameOver}
      phase={phase}
      matchId={matchId}
      onMove={makeMove}
      onLeave={leaveMatch}
      error={error}
      onDismissError={() => setError(null)}
    />
  );
}