// match_handler.ts - Server-Authoritative Tic-Tac-Toe Game Logic

// Op Codes
export enum OpCode {
  MOVE        = 1,  // Client → Server: player makes a move
  GAME_STATE  = 2,  // Server → Client: full game state update
  GAME_OVER   = 3,  // Server → Client: game ended
  PLAYER_INFO = 4,  // Server → Client: player assignments
  ERROR       = 5,  // Server → Client: error message
  WAITING     = 6,  // Server → Client: waiting for opponent
}

export interface GameState {
  board: (string | null)[];          // 9 cells: null | "X" | "O"
  playerSymbols: Record<string, string>; // userId → "X" | "O"
  presences: Record<string, nkruntime.Presence>;
  currentTurn: string;               // "X" | "O"
  winner: string | null;             // userId of winner, or null
  winnerSymbol: string | null;
  isDraw: boolean;
  gameOver: boolean;
  ticksSinceLastMove: number;
  moveTimeoutTicks: number;          // ticks before timeout (tickRate=1s, so 60 = 60s)
}

interface MoveMessage {
  position: number; // 0-8
}

const WIN_CONDITIONS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // cols
  [0, 4, 8], [2, 4, 6],             // diagonals
];

function checkWinner(board: (string | null)[]): string | null {
  for (const [a, b, c] of WIN_CONDITIONS) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a] as string;
    }
  }
  return null;
}

function checkDraw(board: (string | null)[]): boolean {
  return board.every((cell) => cell !== null);
}

function buildStateMessage(state: GameState) {
  return JSON.stringify({
    board: state.board,
    currentTurn: state.currentTurn,
    playerSymbols: state.playerSymbols,
    gameOver: state.gameOver,
    winner: state.winner,
    winnerSymbol: state.winnerSymbol,
    isDraw: state.isDraw,
  });
}

// Match Lifecycle 

export const matchInit: nkruntime.MatchInitFunction = function (
  ctx: nkruntime.Context,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  params: Record<string, string>
): { state: GameState; tickRate: number; label: string } {
  const state: GameState = {
    board: Array(9).fill(null),
    playerSymbols: {},
    presences: {},
    currentTurn: "X",
    winner: null,
    winnerSymbol: null,
    isDraw: false,
    gameOver: false,
    ticksSinceLastMove: 0,
    moveTimeoutTicks: 0, // 0 = no timeout (classic mode)
  };

  logger.info("Match initialized");

  return {
    state,
    tickRate: 1, // 1 tick per second
    label: JSON.stringify({ open: true, playerCount: 0 }),
  };
};

export const matchJoinAttempt: nkruntime.MatchJoinAttemptFunction = function (
  ctx: nkruntime.Context,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  dispatcher: nkruntime.MatchDispatcher,
  tick: number,
  state: nkruntime.MatchState,
  presence: nkruntime.Presence,
  metadata: Record<string, any>
): { state: nkruntime.MatchState; accept: boolean; rejectMessage?: string } | null {
  const gameState = state as GameState;

  if (gameState.gameOver) {
    return { state: gameState, accept: false, rejectMessage: "Game already over" };
  }

  const playerCount = Object.keys(gameState.presences).length;
  if (playerCount >= 2) {
    return { state: gameState, accept: false, rejectMessage: "Match is full" };
  }

  // Prevent duplicate join
  if (gameState.presences[presence.userId]) {
    return { state: gameState, accept: false, rejectMessage: "Already in match" };
  }

  return { state: gameState, accept: true };
};

export const matchJoin: nkruntime.MatchJoinFunction = function (
  ctx: nkruntime.Context,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  dispatcher: nkruntime.MatchDispatcher,
  tick: number,
  state: nkruntime.MatchState,
  presences: nkruntime.Presence[]
): { state: nkruntime.MatchState } | null {
  const gameState = state as GameState;

  for (const presence of presences) {
    const existing = Object.keys(gameState.presences).length;
    const symbol = existing === 0 ? "X" : "O";
    gameState.playerSymbols[presence.userId] = symbol;
    gameState.presences[presence.userId] = presence;

    logger.info(`Player ${presence.userId} (${presence.username}) joined as ${symbol}`);
  }

  const playerCount = Object.keys(gameState.presences).length;

  // Update match label
  dispatcher.matchLabelUpdate(
    JSON.stringify({ open: playerCount < 2, playerCount })
  );

  if (playerCount < 2) {
    // Notify joining player to wait
    for (const presence of presences) {
      dispatcher.broadcastMessage(
        OpCode.WAITING,
        JSON.stringify({ message: "Waiting for opponent..." }),
        [presence]
      );
    }
  } else {
    // Both players present — send player info then initial game state
    const allPresences = Object.values(gameState.presences);

    for (const p of allPresences) {
      dispatcher.broadcastMessage(
        OpCode.PLAYER_INFO,
        JSON.stringify({
          yourSymbol: gameState.playerSymbols[p.userId],
          opponentSymbol: gameState.playerSymbols[p.userId] === "X" ? "O" : "X",
          players: Object.entries(gameState.playerSymbols).map(([uid, sym]) => ({
            userId: uid,
            username: gameState.presences[uid]?.username ?? uid,
            symbol: sym,
          })),
        }),
        [p]
      );
    }

    dispatcher.broadcastMessage(OpCode.GAME_STATE, buildStateMessage(gameState));
  }

  return { state: gameState };
};

export const matchLeave: nkruntime.MatchLeaveFunction = function (
  ctx: nkruntime.Context,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  dispatcher: nkruntime.MatchDispatcher,
  tick: number,
  state: nkruntime.MatchState,
  presences: nkruntime.Presence[]
): { state: nkruntime.MatchState } | null {
  const gameState = state as GameState;

  for (const presence of presences) {
    logger.info(`Player ${presence.userId} left the match`);
    delete gameState.presences[presence.userId];
  }

  // If game was in progress, the remaining player wins by forfeit
  if (!gameState.gameOver && Object.keys(gameState.playerSymbols).length === 2) {
    const remainingPresences = Object.values(gameState.presences);
    if (remainingPresences.length === 1) {
      const remainingUserId = remainingPresences[0].userId;
      gameState.winner = remainingUserId;
      gameState.winnerSymbol = gameState.playerSymbols[remainingUserId];
      gameState.gameOver = true;

      dispatcher.broadcastMessage(
        OpCode.GAME_OVER,
        JSON.stringify({
          winner: remainingUserId,
          winnerSymbol: gameState.winnerSymbol,
          reason: "opponent_disconnected",
          board: gameState.board,
        })
      );

      // Record win/loss
      try {
        const leavingPresences = presences;
        for (const p of leavingPresences) {
          nk.storageWrite([
            {
              collection: "player_stats",
              key: "stats",
              userId: remainingUserId,
              value: { increment_wins: 1 },
              permissionRead: 1,
              permissionWrite: 0,
            },
          ]);
          nk.storageWrite([
            {
              collection: "player_stats",
              key: "stats",
              userId: p.userId,
              value: { increment_losses: 1 },
              permissionRead: 1,
              permissionWrite: 0,
            },
          ]);
        }
      } catch (e) {
        logger.warn("Failed to record stats on disconnect: " + e);
      }
    }
  }

  return { state: gameState };
};

export const matchLoop: nkruntime.MatchLoopFunction = function (
  ctx: nkruntime.Context,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  dispatcher: nkruntime.MatchDispatcher,
  tick: number,
  state: nkruntime.MatchState,
  messages: nkruntime.MatchMessage[]
): { state: nkruntime.MatchState } | null {
  const gameState = state as GameState;

  // Terminate empty matches
  if (Object.keys(gameState.presences).length === 0) {
    logger.info("Match empty, terminating");
    return null;
  }

  // Process messages only when 2 players are present and game is active
  if (!gameState.gameOver) {
    for (const message of messages) {
      if (message.opCode !== OpCode.MOVE) continue;

      const senderId = message.sender.userId;
      const senderSymbol = gameState.playerSymbols[senderId];

      // Validation 
      if (!senderSymbol) {
        logger.warn(`Unknown player ${senderId} sent move`);
        continue;
      }

      if (senderSymbol !== gameState.currentTurn) {
        dispatcher.broadcastMessage(
          OpCode.ERROR,
          JSON.stringify({ message: "Not your turn" }),
          [message.sender]
        );
        continue;
      }

      let moveData: MoveMessage;
      try {
        moveData = JSON.parse(nk.binaryToString(message.data));
      } catch (e) {
        dispatcher.broadcastMessage(
          OpCode.ERROR,
          JSON.stringify({ message: "Invalid move data" }),
          [message.sender]
        );
        continue;
      }

      const pos = moveData.position;
      if (typeof pos !== "number" || pos < 0 || pos > 8 || !Number.isInteger(pos)) {
        dispatcher.broadcastMessage(
          OpCode.ERROR,
          JSON.stringify({ message: "Invalid position (must be 0-8)" }),
          [message.sender]
        );
        continue;
      }

      if (gameState.board[pos] !== null) {
        dispatcher.broadcastMessage(
          OpCode.ERROR,
          JSON.stringify({ message: "Cell already occupied" }),
          [message.sender]
        );
        continue;
      }

      // Apply Move 
      gameState.board[pos] = senderSymbol;
      gameState.ticksSinceLastMove = 0;

      // Check win / draw
      const winnerSymbol = checkWinner(gameState.board);
      if (winnerSymbol) {
        gameState.winner = senderId;
        gameState.winnerSymbol = winnerSymbol;
        gameState.gameOver = true;

        dispatcher.broadcastMessage(OpCode.GAME_STATE, buildStateMessage(gameState));
        dispatcher.broadcastMessage(
          OpCode.GAME_OVER,
          JSON.stringify({
            winner: senderId,
            winnerSymbol,
            reason: "win",
            board: gameState.board,
          })
        );

        // Persist stats
        try {
          const loser = Object.keys(gameState.playerSymbols).find(
            (uid) => uid !== senderId
          );
          nk.leaderboardRecordWrite("global_wins", senderId, message.sender.username, 1);
          if (loser) {
            nk.leaderboardRecordWrite("global_wins", loser, "", 0);
          }
        } catch (e) {
          logger.warn("Leaderboard write failed: " + e);
        }
      } else if (checkDraw(gameState.board)) {
        gameState.isDraw = true;
        gameState.gameOver = true;

        dispatcher.broadcastMessage(OpCode.GAME_STATE, buildStateMessage(gameState));
        dispatcher.broadcastMessage(
          OpCode.GAME_OVER,
          JSON.stringify({ reason: "draw", board: gameState.board })
        );
      } else {
        // Switch turn
        gameState.currentTurn = gameState.currentTurn === "X" ? "O" : "X";
        dispatcher.broadcastMessage(OpCode.GAME_STATE, buildStateMessage(gameState));
      }
    }
  }

  return { state: gameState };
};

export const matchTerminate: nkruntime.MatchTerminateFunction = function (
  ctx: nkruntime.Context,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  dispatcher: nkruntime.MatchDispatcher,
  tick: number,
  state: nkruntime.MatchState,
  graceSeconds: number
): { state: nkruntime.MatchState } | null {
  logger.info("Match terminated");
  return { state };
};
