// rpc_handlers.ts - RPC functions for matchmaking

// RPC: Create a new match and return its ID
export const rpcCreateMatch: nkruntime.RpcFunction = function (
  ctx: nkruntime.Context,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  payload: string
): string {
  const matchId = nk.matchCreate("tictactoe", {});
  logger.info(`Match created: ${matchId} by user ${ctx.userId}`);
  return JSON.stringify({ matchId });
};

// RPC: Find an open match or create one
export const rpcFindMatch: nkruntime.RpcFunction = function (
  ctx: nkruntime.Context,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  payload: string
): string {
  // List open matches (label.open == true, 1 player waiting)
  const matches = nk.matchList(
    10,    // limit
    true,  // authoritative
    null,  // label (filter by label)
    1,     // min players
    1,     // max players (waiting matches have exactly 1 player)
    '{"open": true}' // label filter
  );

  if (matches && matches.length > 0) {
    // Join the first available match
    const match = matches[0];
    logger.info(`Found existing match: ${match.matchId} for user ${ctx.userId}`);
    return JSON.stringify({ matchId: match.matchId });
  }

  // No open matches — create a new one
  const matchId = nk.matchCreate("tictactoe", {});
  logger.info(`No open matches found, created new match: ${matchId} for user ${ctx.userId}`);
  return JSON.stringify({ matchId });
};
