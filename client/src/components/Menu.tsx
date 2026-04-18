// components/Menu.tsx
import { useState } from 'react';
import { Session } from '@heroiclabs/nakama-js';

interface MenuProps {
  session: Session;
  onFindMatch: () => void;
  onCreateMatch: () => void;
  onJoinById: (roomId: string) => void;
  error: string | null;
  onDismissError: () => void;
}

export default function Menu({ session, onFindMatch, onCreateMatch, onJoinById, error, onDismissError }: MenuProps) {
  const displayName = session.username || 'Player';
  const [roomId, setRoomId] = useState('');

  const handleJoin = () => {
    const trimmed = roomId.trim();
    if (!trimmed) return;
    onJoinById(trimmed);
  };

  return (
    <div className="screen menu-screen">
      <div className="card">
        <div className="logo-area">
          <span className="logo-x">X</span>
          <span className="logo-sep"> vs </span>
          <span className="logo-o">O</span>
        </div>
        <h1 className="title">Tic-Tac-Toe</h1>

        <div className="welcome-badge">
          <span className="welcome-icon">👤</span>
          <span>Welcome, <strong>{displayName}</strong></span>
        </div>

        {error && (
          <div className="error-banner" onClick={onDismissError}>
            <span>{error}</span>
            <button className="dismiss-btn">✕</button>
          </div>
        )}

        <div className="menu-actions">
          <button className="btn btn-primary btn-large" onClick={onFindMatch}>
            <span className="btn-icon">🔍</span>
            Quick Match
            <span className="btn-desc">Auto-match with a player</span>
          </button>

          <button className="btn btn-secondary btn-large" onClick={onCreateMatch}>
            <span className="btn-icon">🏠</span>
            Create Room
            <span className="btn-desc">Share room with a friend</span>
          </button>

          <div className="join-room-section">
            <p className="join-room-label">— or join with a Room ID —</p>
            <input
              className="input"
              type="text"
              placeholder="Paste Room ID here"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
            />
            <button
              className="btn btn-join"
              onClick={handleJoin}
              disabled={!roomId.trim()}
            >
              Join Room
            </button>
          </div>
        </div>

        <p className="footer-note">Real-time multiplayer · Server-authoritative</p>
      </div>
    </div>
  );
}