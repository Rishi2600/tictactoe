// components/Login.tsx
import { useState } from 'react';

interface LoginProps {
  onLogin: (username: string) => void;
  error: string | null;
}

export default function Login({ onLogin, error }: LoginProps) {
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    const trimmed = username.trim();
    if (!trimmed || trimmed.length < 2) return;
    setLoading(true);
    await onLogin(trimmed);
    setLoading(false);
  };

  return (
    <div className="screen login-screen">
      <div className="card login-card">
        <div className="logo-area">
          <span className="logo-x">X</span>
          <span className="logo-sep"> vs </span>
          <span className="logo-o">O</span>
        </div>
        <h1 className="title">Tic-Tac-Toe</h1>
        <p className="subtitle">Multiplayer · Real-time</p>

        <div className="input-group">
          <input
            className="input"
            type="text"
            placeholder="Enter your username"
            value={username}
            maxLength={20}
            onChange={(e) => setUsername(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
            autoFocus
          />
          <button
            className="btn btn-primary"
            onClick={handleSubmit}
            disabled={loading || username.trim().length < 2}
          >
            {loading ? 'Connecting...' : 'Play Now'}
          </button>
        </div>

        {error && <p className="error-msg">{error}</p>}

        <p className="hint">Min 2 characters · Anonymous device login</p>
      </div>
    </div>
  );
}
