// hooks/useNakama.ts
import { useCallback, useEffect, useRef, useState } from 'react';
import { Client, Session, Socket } from '@heroiclabs/nakama-js';
import {
  CellValue,
  GameOverData,
  GamePhase,
  GameState,
  OpCode,
  PlayerInfo,
} from '../types';

// ── Config ────────────────────────────────────────────────────────────────────
const NAKAMA_HOST       = import.meta.env.VITE_NAKAMA_HOST       || 'localhost';
const NAKAMA_PORT       = import.meta.env.VITE_NAKAMA_PORT       || '7350';
const NAKAMA_USE_SSL    = import.meta.env.VITE_NAKAMA_USE_SSL    === 'true';
const NAKAMA_SERVER_KEY = import.meta.env.VITE_NAKAMA_SERVER_KEY || 'defaultkey';

const client = new Client(
  NAKAMA_SERVER_KEY,
  NAKAMA_HOST,
  NAKAMA_PORT,
  NAKAMA_USE_SSL
);

// ── Hook ──────────────────────────────────────────────────────────────────────
export function useNakama() {
  const [phase,        setPhase]        = useState<GamePhase>('login');
  const [session,      setSession]      = useState<Session | null>(null);
  const [myInfo,       setMyInfo]       = useState<PlayerInfo | null>(null);
  const [opponentInfo, setOpponentInfo] = useState<PlayerInfo | null>(null);
  const [gameState,    setGameState]    = useState<GameState | null>(null);
  const [gameOver,     setGameOver]     = useState<GameOverData | null>(null);
  const [error,        setError]        = useState<string | null>(null);
  const [matchId,      setMatchId]      = useState<string | null>(null);

  const socketRef  = useRef<Socket | null>(null);
  const matchIdRef = useRef<string | null>(null);

  useEffect(() => { matchIdRef.current = matchId; }, [matchId]);

  // ── Auth ───────────────────────────────────────────────────────────────────
  const login = useCallback(async (username: string) => {
    setError(null);
    try {
      let deviceId = localStorage.getItem('nakama_device_id');
      if (!deviceId) {
        deviceId = crypto.randomUUID();
        localStorage.setItem('nakama_device_id', deviceId);
      }
      const sess = await client.authenticateDevice(deviceId, true, username);
      setSession(sess);
      setPhase('menu');
    } catch (e: any) {
      setError(e?.message ?? 'Login failed — is the Nakama server running?');
    }
  }, []);

  // ── Socket setup ───────────────────────────────────────────────────────────
  const connectSocket = useCallback(async (sess: Session): Promise<Socket> => {
    if (socketRef.current) {
      try { socketRef.current.disconnect(true); } catch (_) {}
      socketRef.current = null;
    }

    const socket = client.createSocket(NAKAMA_USE_SSL, false);
    socketRef.current = socket;

    socket.ondisconnect = () => {
      setError('Disconnected from server');
      setPhase('menu');
    };

    socket.onmatchdata = (matchData) => {
      const opCode = matchData.op_code as OpCode;
      let payload: Record<string, any> = {};
      if (matchData.data && matchData.data.length > 0) {
        try {
          payload = JSON.parse(new TextDecoder().decode(matchData.data));
        } catch (_) {}
      }

      switch (opCode) {
        case OpCode.WAITING:
          setPhase('waiting');
          break;

        case OpCode.PLAYER_INFO: {
          const mySymbol = payload.yourSymbol as 'X' | 'O';
          const players  = payload.players as PlayerInfo[];
          const me  = players.find((p) => p.symbol === mySymbol)!;
          const opp = players.find((p) => p.symbol !== mySymbol)!;
          setMyInfo(me);
          setOpponentInfo(opp);
          break;
        }

        case OpCode.GAME_STATE: {
          const gs: GameState = {
            board:         payload.board as CellValue[],
            currentTurn:   payload.currentTurn,
            playerSymbols: payload.playerSymbols,
            gameOver:      payload.gameOver,
            winner:        payload.winner,
            winnerSymbol:  payload.winnerSymbol,
            isDraw:        payload.isDraw,
          };
          setGameState(gs);
          setPhase('playing');
          break;
        }

        case OpCode.GAME_OVER: {
          const go: GameOverData = {
            winner:       payload.winner,
            winnerSymbol: payload.winnerSymbol,
            reason:       payload.reason,
            board:        payload.board,
          };
          setGameOver(go);
          setGameState((prev) =>
            prev ? { ...prev, board: payload.board, gameOver: true } : prev
          );
          setPhase('game_over');
          break;
        }

        case OpCode.ERROR:
          setError(payload.message ?? 'Server error');
          break;
      }
    };

    await socket.connect(sess, true);
    return socket;
  }, []);

  // ── Reset helper ───────────────────────────────────────────────────────────
  const resetGameState = useCallback(() => {
    setGameState(null);
    setGameOver(null);
    setMyInfo(null);
    setOpponentInfo(null);
    setMatchId(null);
    setError(null);
  }, []);

  // ── Quick Match ────────────────────────────────────────────────────────────
  const findMatch = useCallback(async () => {
    if (!session) return;
    resetGameState();
    setPhase('matchmaking');
    try {
      const socket   = await connectSocket(session);
      const response = await client.rpc(session, 'find_match', {});
      const { matchId: mid } = response.payload as { matchId: string };
      setMatchId(mid);
      await socket.joinMatch(mid);
    } catch (e: any) {
      setError(e?.message ?? 'Matchmaking failed');
      setPhase('menu');
    }
  }, [session, connectSocket, resetGameState]);

  // ── Create Room ────────────────────────────────────────────────────────────
  const createMatch = useCallback(async () => {
    if (!session) return;
    resetGameState();
    setPhase('matchmaking');
    try {
      const socket   = await connectSocket(session);
      const response = await client.rpc(session, 'create_match', {});
      const { matchId: mid } = response.payload as { matchId: string };
      setMatchId(mid);
      await socket.joinMatch(mid);
      setPhase('waiting');
    } catch (e: any) {
      setError(e?.message ?? 'Failed to create match');
      setPhase('menu');
    }
  }, [session, connectSocket, resetGameState]);

  // ── Make Move ──────────────────────────────────────────────────────────────
  const makeMove = useCallback(async (position: number) => {
    const socket = socketRef.current;
    const mid    = matchIdRef.current;
    if (!socket || !mid) return;
    try {
      await socket.sendMatchState(mid, OpCode.MOVE, JSON.stringify({ position }));
    } catch (e: any) {
      setError(e?.message ?? 'Failed to send move');
    }
  }, []);

  // ── Join by Room ID ────────────────────────────────────────────────────────────
  const joinById = useCallback(async (roomId: string) => {
    if (!session) return;
    resetGameState();
    setPhase("matchmaking");
    try {
      const socket = await connectSocket(session);
      setMatchId(roomId);
      await socket.joinMatch(roomId);
    } catch (e: any) {
      setError(e?.message ?? "Failed to join room — check the Room ID");
      setPhase("menu");
    }
  }, [session, connectSocket, resetGameState]);

  // ── Leave Match ────────────────────────────────────────────────────────────
  const leaveMatch = useCallback(async () => {
    const socket = socketRef.current;
    const mid    = matchIdRef.current;
    if (socket && mid) {
      try { await socket.leaveMatch(mid); } catch (_) {}
    }
    resetGameState();
    setPhase('menu');
  }, [resetGameState]);

  // ── Cleanup ────────────────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      if (socketRef.current) {
        try { socketRef.current.disconnect(true); } catch (_) {}
      }
    };
  }, []);

  return {
    phase, session, myInfo, opponentInfo, gameState, gameOver,
    error, matchId, login, findMatch, createMatch, joinById, makeMove, leaveMatch, setError,
  };
}