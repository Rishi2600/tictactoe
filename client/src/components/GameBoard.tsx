// components/GameBoard.tsx
import { CellValue, GameOverData, GameState, PlayerInfo } from '../types';

interface GameBoardProps {
  gameState: GameState | null;
  myInfo: PlayerInfo | null;
  opponentInfo: PlayerInfo | null;
  gameOver: GameOverData | null;
  phase: string;
  matchId: string | null;
  onMove: (position: number) => void;
  onLeave: () => void;
  error: string | null;
  onDismissError: () => void;
}

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function getWinLine(board: CellValue[]): number[] | null {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return line;
    }
  }
  return null;
}

export default function GameBoard({
  gameState,
  myInfo,
  opponentInfo,
  gameOver,
  phase,
  matchId,
  onMove,
  onLeave,
  error,
  onDismissError,
}: GameBoardProps) {
  const isMyTurn =
    gameState && myInfo && gameState.currentTurn === myInfo.symbol && !gameState.gameOver;

  const winLine = gameState ? getWinLine(gameState.board) : null;

  const getStatusMessage = () => {
    if (phase === 'waiting') return '⏳ Waiting for opponent to join...';
    if (phase === 'matchmaking') return '🔍 Finding a match...';
    if (!gameState) return '⏳ Loading game...';
    if (phase === 'game_over' && gameOver) {
      if (gameOver.reason === 'opponent_disconnected') return '🏃 Opponent disconnected — You win!';
      if (gameOver.reason === 'draw') return "🤝 It's a draw!";
      if (gameOver.winner === myInfo?.userId) return '🎉 You Win!';
      return '😔 You Lose!';
    }
    if (isMyTurn) return `🟢 Your turn (${myInfo?.symbol})`;
    return `⌛ Opponent's turn (${gameState.currentTurn})`;
  };

  const statusClass = () => {
    if (phase === 'game_over' && gameOver) {
      if (gameOver.reason === 'draw') return 'status-draw';
      if (gameOver.winner === myInfo?.userId) return 'status-win';
      return 'status-lose';
    }
    return isMyTurn ? 'status-your-turn' : 'status-wait';
  };

  const renderCell = (index: number) => {
    const value = gameState?.board[index];
    const isWinCell = winLine?.includes(index);
    const isClickable =
      isMyTurn && !value && phase === 'playing';

    return (
      <button
        key={index}
        className={`cell ${value ? `cell-${value.toLowerCase()}` : ''} ${isWinCell ? 'cell-win' : ''} ${isClickable ? 'cell-clickable' : ''}`}
        onClick={() => isClickable && onMove(index)}
        disabled={!isClickable}
        aria-label={`Cell ${index + 1}: ${value || 'empty'}`}
      >
        <span className="cell-content">
          {value === 'X' && <span className="x-mark">✕</span>}
          {value === 'O' && <span className="o-mark">○</span>}
        </span>
      </button>
    );
  };

  return (
    <div className="screen game-screen">
      <div className="game-container">
        {/* Header */}
        <div className="game-header">
          <button className="btn-back" onClick={onLeave} aria-label="Leave game">
            ← Leave
          </button>
          <h2 className="game-title">Tic-Tac-Toe</h2>
          <div className="match-id-badge" title={matchId || ''}>
            #{matchId?.slice(0, 6) || '------'}
          </div>
        </div>

        {/* Player cards */}
        <div className="players-row">
          <PlayerCard
            info={myInfo}
            label="You"
            isActive={gameState?.currentTurn === myInfo?.symbol && !gameState?.gameOver}
            isWinner={gameOver?.winner === myInfo?.userId}
          />
          <div className="vs-divider">VS</div>
          <PlayerCard
            info={opponentInfo}
            label="Opponent"
            isActive={gameState?.currentTurn === opponentInfo?.symbol && !gameState?.gameOver}
            isWinner={gameOver?.winner === opponentInfo?.userId}
          />
        </div>

        {/* Status bar */}
        <div className={`status-bar ${statusClass()}`}>
          {getStatusMessage()}
        </div>

        {error && (
          <div className="error-banner" onClick={onDismissError}>
            {error} <button className="dismiss-btn">✕</button>
          </div>
        )}

        {/* Board */}
        <div className={`board ${phase === 'game_over' ? 'board-over' : ''}`}>
          {Array.from({ length: 9 }, (_, i) => renderCell(i))}
        </div>

        {/* Game over actions */}
        {phase === 'game_over' && (
          <div className="game-over-actions">
            <button className="btn btn-primary" onClick={onLeave}>
              Play Again
            </button>
          </div>
        )}

        {/* Waiting state */}
        {(phase === 'waiting' || phase === 'matchmaking') && (
          <div className="waiting-overlay">
            <div className="spinner" />
            <p>{phase === 'waiting' ? 'Share your Room ID with a friend:' : 'Searching for opponent...'}</p>
            {phase === 'waiting' && matchId && (
              <div className="room-id-display">
                <code>{matchId}</code>
                <button
                  className="btn-copy"
                  onClick={() => navigator.clipboard.writeText(matchId)}
                >
                  📋 Copy
                </button>
              </div>
            )}
            <button className="btn btn-ghost" onClick={onLeave}>Cancel</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Player Card ───────────────────────────────────────────────────────────────
interface PlayerCardProps {
  info: PlayerInfo | null;
  label: string;
  isActive: boolean;
  isWinner: boolean;
}

function PlayerCard({ info, label, isActive, isWinner }: PlayerCardProps) {
  return (
    <div className={`player-card ${isActive ? 'player-active' : ''} ${isWinner ? 'player-winner' : ''}`}>
      <div className={`player-symbol symbol-${info?.symbol?.toLowerCase() || 'unknown'}`}>
        {info?.symbol || '?'}
      </div>
      <div className="player-details">
        <div className="player-label">{label}</div>
        <div className="player-name">{info?.username || '...'}</div>
      </div>
      {isActive && <div className="active-dot" />}
      {isWinner && <div className="winner-crown">👑</div>}
    </div>
  );
}
