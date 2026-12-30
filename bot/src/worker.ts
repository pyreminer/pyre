import {
  createPublicClient,
  createWalletClient,
  defineChain,
  encodePacked,
  fallback,
  formatEther,
  http,
  keccak256,
  parseAbi,
  parseEther,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";

export interface Env {
  PYRE_KEEPER_STATE: KVNamespace;
  KEEPER_PRIVATE_KEY: string;
  RPC_URL: string;
  CHAIN_ID: string;
  BOARD_ADDRESS: string;
  TREASURY_ADDRESS: string;
  BUYBACK_THRESHOLD_ETH: string;
}

interface KeeperState {
  currentSeed: Hex;
  autoMiners: Address[];
  lastBlockScanned: string;
  lastAutoMineRound: string;
}

const BOARD_ABI = parseAbi([
  "function getCurrentBoard() view returns (uint256 roundId, uint64 startTime, uint64 endTime, uint32 distributionMask, uint256 totalDeployed, uint256 motherlode, uint256[25] squareEth, uint32[25] squareMiners)",
  "function currentSeedHash() view returns (bytes32)",
  "function resetRound(bytes32 revealedSeed, bytes32 nextSeedHash)",
  "function executeAutoMine(address[] calldata targetMiners)",
  "event AutoMineConfigured(address indexed miner, bool enabled, bool randomMode, uint8 numSquares, uint32 squareMask, uint256 ethPerSquare, uint256 newBalance)",
]);

const TREASURY_ABI = parseAbi([
  "function swapRouter() view returns (address)",
  "function executeBuyback(uint256 ethAmount, uint256 minPyreOut)",
]);

const STATE_KEY = "keeper_state_v1";
const LOCK_KEY = "keeper_lock_v1";
const GENESIS_SEED = keccak256("0x707972652d67656e657369732d736565642d31");

function randomSeed(): Hex {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let hex = "0x";
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, "0");
  }
  return hex as Hex;
}

function makeClients(env: Env) {
  const chainId = Number(env.CHAIN_ID || "57073");
  const rpcUrl = env.RPC_URL || "https://rpc-gel.inkonchain.com";
  const inkChain = defineChain({
    id: chainId,
    name: chainId === 57073 ? "Ink" : "Ink Sepolia",
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: [rpcUrl] } },
  });
  const account = privateKeyToAccount(env.KEEPER_PRIVATE_KEY as Hex);
  const transport =
    chainId === 57073
      ? fallback([
          http(rpcUrl, { timeout: 6000 }),
          http("https://rpc-qnd.inkonchain.com", { timeout: 6000 }),
          http("https://ink.drpc.org", { timeout: 6000 }),
        ])
      : http(rpcUrl, { timeout: 6000 });
  const publicClient = createPublicClient({ chain: inkChain, transport });
  const walletClient = createWalletClient({ account, chain: inkChain, transport });
  return { account, publicClient, walletClient, inkChain };
}

async function loadState(kv: KVNamespace): Promise<KeeperState> {
  const raw = await kv.get(STATE_KEY);
  if (raw) {
    const parsed = JSON.parse(raw) as Partial<KeeperState>;
    return {
      currentSeed: (parsed.currentSeed as Hex) || GENESIS_SEED,
      autoMiners: parsed.autoMiners || [],
      lastBlockScanned: parsed.lastBlockScanned || "0",
      lastAutoMineRound: parsed.lastAutoMineRound || "0",
    };
  }
  return {
    currentSeed: GENESIS_SEED,
    autoMiners: [],
    lastBlockScanned: "0",
    lastAutoMineRound: "0",
  };
}

async function saveState(kv: KVNamespace, state: KeeperState): Promise<void> {
  await kv.put(STATE_KEY, JSON.stringify(state));
}

function deterministicSeed(privateKey: string, roundId: bigint): Hex {
  const pk = (privateKey.startsWith("0x") ? privateKey : `0x${privateKey}`) as Hex;
  return keccak256(encodePacked(["bytes32", "string", "uint256"], [pk, "pyre-seed-v1", roundId]));
}

let inFlightTick: Promise<Record<string, unknown>> | null = null;

function runTick(env: Env): Promise<Record<string, unknown>> {
  if (inFlightTick) return inFlightTick;
  inFlightTick = executeTick(env).finally(() => {
    inFlightTick = null;
  });
  return inFlightTick;
}

async function executeTick(env: Env): Promise<Record<string, unknown>> {
  const actions: string[] = [];
  {
    const { account, publicClient, walletClient } = makeClients(env);
    const boardAddress = env.BOARD_ADDRESS as Address;
    const treasuryAddress = env.TREASURY_ADDRESS as Address | undefined;
    const buybackThreshold = parseEther(env.BUYBACK_THRESHOLD_ETH || "0.05");

    const state = await loadState(env.PYRE_KEEPER_STATE);

    // 1. Scan AutoMineConfigured events (max 900 blocks per RPC limit)
    try {
      const latest = await publicClient.getBlockNumber();
      const fromBlock =
        state.lastBlockScanned === "0"
          ? latest > 500n
            ? latest - 500n
            : 0n
          : BigInt(state.lastBlockScanned) + 1n;
      if (fromBlock <= latest) {
        const toBlock = latest - fromBlock > 900n ? fromBlock + 900n : latest;
        const logs = await publicClient.getLogs({
          address: boardAddress,
          event: BOARD_ABI[4],
          fromBlock,
          toBlock,
        });
        const set = new Set<Address>(state.autoMiners);
        for (const log of logs) {
          const miner = log.args.miner as Address | undefined;
          const enabled = log.args.enabled as boolean | undefined;
          if (!miner) continue;
          if (enabled) set.add(miner);
          else set.delete(miner);
        }
        state.autoMiners = Array.from(set);
        state.lastBlockScanned = toBlock.toString();
        await saveState(env.PYRE_KEEPER_STATE, state);
      }
    } catch (err) {
      actions.push(`scan_warn:${(err as Error).message}`);
    }

    // 2. Read current board + on-chain timestamp
    const [board, latestBlock] = await Promise.all([
      publicClient.readContract({
        address: boardAddress,
        abi: BOARD_ABI,
        functionName: "getCurrentBoard",
      }),
      publicClient.getBlock(),
    ]);

    const [roundId, startTime, endTime, , totalDeployed] = board;
    const now = latestBlock.timestamp;

    // 3. Execute Auto-Mine once per round
    if (
      state.autoMiners.length > 0 &&
      BigInt(state.lastAutoMineRound) !== roundId &&
      (startTime === 0n || now < endTime)
    ) {
      const tx = await walletClient.writeContract({
        address: boardAddress,
        abi: BOARD_ABI,
        functionName: "executeAutoMine",
        args: [state.autoMiners],
      });
      const receipt = await publicClient.waitForTransactionReceipt({ hash: tx });
      if (receipt.status === "success") {
        state.lastAutoMineRound = roundId.toString();
        await saveState(env.PYRE_KEEPER_STATE, state);
        actions.push(`automine:${tx}`);
      }
    }

    // 4. Settle round when timer expires (if 1-4s early due to client clock skew, wait briefly & settle now)
    let settleNow = now;
    if (startTime > 0n && endTime > settleNow && endTime - settleNow <= 4n) {
      const waitMs = Number(endTime - settleNow + 1n) * 1000;
      await new Promise((r) => setTimeout(r, waitMs));
      const freshBlock = await publicClient.getBlock();
      settleNow = freshBlock.timestamp;
    }

    if (startTime > 0n && settleNow >= endTime) {
      const onChainHash = await publicClient.readContract({
        address: boardAddress,
        abi: BOARD_ABI,
        functionName: "currentSeedHash",
      });

      // Deterministic seed first (zero KV latency / zero edge cache stale issues),
      // with KV fallback for the single transition round from legacy random seeds.
      const detSeed = deterministicSeed(env.KEEPER_PRIVATE_KEY, roundId);
      let revealSeed: Hex | null = null;
      if (keccak256(detSeed) === onChainHash) {
        revealSeed = detSeed;
      } else if (keccak256(state.currentSeed) === onChainHash) {
        revealSeed = state.currentSeed;
      } else {
        const backup = (await env.PYRE_KEEPER_STATE.get(`seed_backup_${roundId}`)) as Hex | null;
        if (backup && keccak256(backup) === onChainHash) {
          revealSeed = backup;
        }
      }

      if (!revealSeed) {
        actions.push("seed_mismatch");
      } else {
        const nextSeed = deterministicSeed(env.KEEPER_PRIVATE_KEY, roundId + 1n);
        const nextSeedHash = keccak256(nextSeed);

        try {
          const tx = await walletClient.writeContract({
            address: boardAddress,
            abi: BOARD_ABI,
            functionName: "resetRound",
            args: [revealSeed, nextSeedHash],
          });
          const receipt = await publicClient.waitForTransactionReceipt({ hash: tx });
          if (receipt.status !== "success") {
            throw new Error(`resetRound reverted: ${tx}`);
          }
          actions.push(`resetRound:${roundId}:${tx}`);
        } catch (err) {
          const msg = (err as Error).message || "";
          if (msg.includes("RoundAlreadySettled") || msg.includes("RoundNotEnded")) {
            actions.push("already_handled");
          } else {
            throw err;
          }
        }
      }
    }

    // 5. Trigger Buyback & Burn if treasury balance >= threshold and router configured
    if (treasuryAddress) {
      const bal = await publicClient.getBalance({ address: treasuryAddress });
      if (bal >= buybackThreshold) {
        const router = await publicClient.readContract({
          address: treasuryAddress,
          abi: TREASURY_ABI,
          functionName: "swapRouter",
        });
        if (router !== "0x0000000000000000000000000000000000000000") {
          const tx = await walletClient.writeContract({
            address: treasuryAddress,
            abi: TREASURY_ABI,
            functionName: "executeBuyback",
            args: [0n, 0n],
          });
          await publicClient.waitForTransactionReceipt({ hash: tx });
          actions.push(`buyback:${tx}`);
        }
      }
    }

    return {
      ok: true,
      keeper: account.address,
      roundId: roundId.toString(),
      startTime: startTime.toString(),
      endTime: endTime.toString(),
      now: now.toString(),
      totalDeployedEth: formatEther(totalDeployed),
      autoMiners: state.autoMiners.length,
      actions,
    };
  }
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export default {
  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(
      runTick(env)
        .then((res) => console.log("[cron tick]", JSON.stringify(res)))
        .catch((err) => console.error("[cron error]", (err as Error).message))
    );
  },

  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    const url = new URL(request.url);

    if (url.pathname === "/tick" && request.method === "POST") {
      try {
        const res = await runTick(env);
        return Response.json(res, { headers: CORS_HEADERS });
      } catch (err) {
        return Response.json(
          { ok: false, error: (err as Error).message },
          { status: 500, headers: CORS_HEADERS }
        );
      }
    }

    if (url.pathname === "/" || url.pathname === "/health") {
      try {
        const { account, publicClient } = makeClients(env);
        const [board, balance] = await Promise.all([
          publicClient.readContract({
            address: env.BOARD_ADDRESS as Address,
            abi: BOARD_ABI,
            functionName: "getCurrentBoard",
          }),
          publicClient.getBalance({ address: account.address }),
        ]);
        const [roundId, startTime, endTime, , totalDeployed] = board;
        return Response.json(
          {
            ok: true,
            service: "pyre-keeper",
            chainId: Number(env.CHAIN_ID),
            keeper: account.address,
            keeperBalanceEth: formatEther(balance),
            roundId: roundId.toString(),
            startTime: startTime.toString(),
            endTime: endTime.toString(),
            totalDeployedEth: formatEther(totalDeployed),
          },
          { headers: CORS_HEADERS }
        );
      } catch (err) {
        return Response.json(
          { ok: false, error: (err as Error).message },
          { status: 500, headers: CORS_HEADERS }
        );
      }
    }

    return new Response("Not Found", { status: 404, headers: CORS_HEADERS });
  },
};
