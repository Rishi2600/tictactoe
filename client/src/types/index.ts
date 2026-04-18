// types/index.ts

export type CellValue = 'X' | 'O' | null;

export type GamePhase =
  | 'login'
  | 'menu'
  | 'matchmaking'
  | 'waiting'
  | 'playing'
  | 'game_over';

export interface PlayerInfo {
  userId: string;
  username: string;
  symbol: 'X' | 'O';
}

export interface GameState {
  board: CellValue[];
  currentTurn: 'X' | 'O';
  playerSymbols: Record<string, string>;
  gameOver: boolean;
  winner: string | null;
  winnerSymbol: string | null;
  isDraw: boolean;
}

export interface GameOverData {
  winner?: string;
  winnerSymbol?: string;
  reason: 'win' | 'draw' | 'opponent_disconnected';
  board: CellValue[];
}

export enum OpCode {
  MOVE        = 1,
  GAME_STATE  = 2,
  GAME_OVER   = 3,
  PLAYER_INFO = 4,
  ERROR       = 5,
  WAITING     = 6,
}
