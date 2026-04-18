// main.ts - Nakama TypeScript Runtime Entry Point
// Registers all RPC functions and the match handler

import { matchInit, matchJoinAttempt, matchJoin, matchLeave, matchLoop, matchTerminate } from "./match_handler";
import { rpcCreateMatch, rpcFindMatch } from "./rpc_handlers";

function InitModule(ctx: nkruntime.Context, logger: nkruntime.Logger, nk: nkruntime.Nakama, initializer: nkruntime.Initializer) {
  // Register the match handler
  initializer.registerMatch("tictactoe", {
    matchInit,
    matchJoinAttempt,
    matchJoin,
    matchLeave,
    matchLoop,
    matchTerminate,
  });

  // Register RPC functions
  initializer.registerRpc("create_match", rpcCreateMatch);
  initializer.registerRpc("find_match", rpcFindMatch);

  logger.info("Tic-Tac-Toe module initialized");
}

// Required by Nakama runtime
// @ts-ignore
globalThis.InitModule = InitModule;
