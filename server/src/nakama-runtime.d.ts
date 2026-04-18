// nakama-runtime.d.ts
// Minimal type declarations for the Nakama TypeScript Runtime (v3.x)
// These types are provided by the Nakama server at runtime; this file
// only exists so TypeScript and your editor can check the code locally.
// Source: https://github.com/heroiclabs/nakama-common/blob/main/runtime/runtime.d.ts

declare namespace nkruntime {

  // Context 
  interface Context {
    env: Record<string, string>;
    executionMode: string;
    node: string;
    version: string;
    headers: Record<string, string[]>;
    queryParams: Record<string, string[]>;
    userId: string;
    username: string;
    vars: Record<string, string>;
    userSessionExp: number;
    sessionId: string;
    clientIp: string;
    clientPort: string;
    matchId: string;
    matchNode: string;
    matchLabel: string;
    matchTickRate: number;
  }

  // Logger 
  interface Logger {
    debug(format: string, ...params: any[]): void;
    info(format: string, ...params: any[]): void;
    warn(format: string, ...params: any[]): void;
    error(format: string, ...params: any[]): void;
  }

  // Presence 
  interface Presence {
    userId: string;
    sessionId: string;
    username: string;
    node: string;
    status?: string;
  }

  // Match Dispatcher 
  interface MatchDispatcher {
    broadcastMessage(
      opCode: number,
      data: string | Uint8Array | null,
      presences?: Presence[] | null,
      sender?: Presence | null,
      reliable?: boolean
    ): void;
    broadcastMessageDeferred(
      opCode: number,
      data: string | Uint8Array | null,
      presences?: Presence[] | null,
      sender?: Presence | null,
      reliable?: boolean
    ): void;
    matchKick(presences: Presence[]): void;
    matchLabelUpdate(label: string): void;
  }

  // Match Message 
  interface MatchMessage {
    sender: Presence;
    persistence: boolean;
    status: string;
    opCode: number;
    data: Uint8Array;
    reliable: boolean;
    receiveTimeMs: number;
  }

  // Match State (opaque) 
  type MatchState = Record<string, any>;

  // Match Listing 
  interface Match {
    matchId: string;
    authoritative: boolean;
    label?: string;
    size: number;
    tickRate: number;
    handlerName: string;
  }

  // Storage 
  interface StorageWriteRequest {
    collection: string;
    key: string;
    userId?: string;
    value: Record<string, any>;
    version?: string;
    permissionRead?: number;
    permissionWrite?: number;
  }

  interface StorageWriteAck {
    collection: string;
    key: string;
    userId: string;
    version: string;
  }

  // Nakama Runtime API 
  interface Nakama {
    /** Convert a binary Uint8Array to a string */
    binaryToString(data: Uint8Array): string;
    /** Convert a string to binary Uint8Array */
    stringToBinary(str: string): Uint8Array;

    /** Create an authoritative match */
    matchCreate(module: string, params?: Record<string, string>): string;

    /** List active matches */
    matchList(
      limit: number,
      authoritative?: boolean,
      label?: string | null,
      minSize?: number | null,
      maxSize?: number | null,
      query?: string | null
    ): Match[];

    /** Write storage objects */
    storageWrite(objects: StorageWriteRequest[]): StorageWriteAck[];

    /** Write a leaderboard record */
    leaderboardRecordWrite(
      leaderboardId: string,
      ownerId: string,
      username?: string,
      score?: number,
      subscore?: number,
      metadata?: Record<string, any>
    ): LeaderboardRecord;

    /** Create a leaderboard */
    leaderboardCreate(
      id: string,
      authoritative: boolean,
      sortOrder?: string,
      operator?: string,
      resetSchedule?: string | null,
      metadata?: Record<string, any>
    ): void;

    /** Get account info */
    accountGetId(userId: string): Account;

    /** Update account */
    accountUpdateId(
      userId: string,
      username?: string,
      displayName?: string,
      timezone?: string,
      location?: string,
      langTag?: string,
      avatarUrl?: string,
      metadata?: Record<string, any>
    ): void;
  }

  interface LeaderboardRecord {
    leaderboardId: string;
    ownerId: string;
    username?: string;
    score: number;
    subscore: number;
    numScore: number;
    maxNumScore: number;
    metadata: Record<string, any>;
    createTime: number;
    updateTime: number;
    expiryTime: number;
    rank: number;
  }

  interface Account {
    userId: string;
    username: string;
    displayName: string;
    avatarUrl: string;
    langTag: string;
    location: string;
    timezone: string;
    metadata: Record<string, any>;
    wallet: string;
    email: string;
    devices: Device[];
    customId: string;
    verifyTime: number;
    disableTime: number;
  }

  interface Device {
    id: string;
  }

  // Initializer 
  interface Initializer {
    /** Register a match handler */
    registerMatch(name: string, handlers: MatchHandler): void;
    /** Register an RPC function callable by clients */
    registerRpc(id: string, func: RpcFunction): void;
    /** Register a before hook */
    registerRtBefore(id: string, func: RtBeforeHookFunction<Envelope>): void;
    /** Register an after hook */
    registerRtAfter(id: string, func: RtAfterHookFunction<Envelope>): void;
  }

  // Match Handler Bundle 
  interface MatchHandler {
    matchInit: MatchInitFunction;
    matchJoinAttempt: MatchJoinAttemptFunction;
    matchJoin: MatchJoinFunction;
    matchLeave: MatchLeaveFunction;
    matchLoop: MatchLoopFunction;
    matchTerminate: MatchTerminateFunction;
    matchSignal?: MatchSignalFunction;
  }

  // Function Signatures 
  type MatchInitFunction = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    params: Record<string, string>
  ) => { state: MatchState; tickRate: number; label: string };

  type MatchJoinAttemptFunction = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    dispatcher: MatchDispatcher,
    tick: number,
    state: MatchState,
    presence: Presence,
    metadata: Record<string, any>
  ) => { state: MatchState; accept: boolean; rejectMessage?: string } | null;

  type MatchJoinFunction = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    dispatcher: MatchDispatcher,
    tick: number,
    state: MatchState,
    presences: Presence[]
  ) => { state: MatchState } | null;

  type MatchLeaveFunction = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    dispatcher: MatchDispatcher,
    tick: number,
    state: MatchState,
    presences: Presence[]
  ) => { state: MatchState } | null;

  type MatchLoopFunction = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    dispatcher: MatchDispatcher,
    tick: number,
    state: MatchState,
    messages: MatchMessage[]
  ) => { state: MatchState } | null;

  type MatchTerminateFunction = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    dispatcher: MatchDispatcher,
    tick: number,
    state: MatchState,
    graceSeconds: number
  ) => { state: MatchState } | null;

  type MatchSignalFunction = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    dispatcher: MatchDispatcher,
    tick: number,
    state: MatchState,
    data: string
  ) => { state: MatchState; data: string } | null;

  type RpcFunction = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    payload: string
  ) => string;

  type RtBeforeHookFunction<T> = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    envelope: T
  ) => T | void;

  type RtAfterHookFunction<T> = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    output: T | null,
    envelope: T
  ) => void;

  interface Envelope {
    [key: string]: any;
  }
}
