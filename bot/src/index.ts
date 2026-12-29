import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
  keccak256,
  parseAbi,
  parseEther,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";

const RPC_URL = process.env.RPC_URL || "https://rpc-gel-sepolia.inkonchain.com";
const CHAIN_ID = Number(process.env.CHAIN_ID || 763373);
const BOARD_ADDRESS = process.env.BOARD_ADDRESS as Address;
const TREASURY_ADDRESS = process.env.TREASURY_ADDRESS as Address | undefined;
const KEEPER_PRIVATE_KEY = process.env.KEEPER_PRIVATE_KEY as Hex;
const POLL_MS = Number(process.env.POLL_MS || 3000);
const BUYBACK_THRESHOLD_ETH = parseEther(process.env.BUYBACK_THRESHOLD_ETH || "0.05");
const STATE_FILE = path.resolve(process.cwd(), ".keeper-state.json");

if (!BOARD_ADDRESS || !KEEPER_PRIVATE_KEY) {
  console.error("Missing BOARD_ADDRESS or KEEPER_PRIVATE_KEY in environment.");
  process.exit(1);
}

const inkChain = defineChain({
  id: CHAIN_ID,
  name: CHAIN_ID === 57073 ? "Ink" : "Ink Sepolia",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
});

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

interface KeeperState {
  currentSeed: Hex;
  autoMiners: Address[];
  lastBlockScanned: string;
}

function loadState(): KeeperState {
  if (fs.existsSync(STATE_FILE)) {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf-8"));
  }
  const genesisSeed = (process.env.INITIAL_SEED as Hex) || keccak256("0x707972652d67656e657369732d736565642d31");
  return { currentSeed: genesisSeed, autoMiners: [], lastBlockScanned: "0" };
}

function saveState(state: KeeperState) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

function randomSeed(): Hex {
  return `0x${crypto.randomBytes(32).toString("hex")}` as Hex;
}

const account = privateKeyToAccount(KEEPER_PRIVATE_KEY);
const publicClient = createPublicClient({ chain: inkChain, transport: http(RPC_URL) });
const walletClient = createWalletClient({ account, chain: inkChain, transport: http(RPC_URL) });

const state = loadState();
let lastAutoMineRound = 0n;
let isTicking = false;

async function scanAutoMiners() {
  try {
    const latest = await publicClient.getBlockNumber();
    const fromBlock = state.lastBlockScanned === "0" ? (latest > 500n ? latest - 500n : 0n) : BigInt(state.lastBlockScanned) + 1n;
    if (fromBlock > latest) return;
    const toBlock = latest - fromBlock > 900n ? fromBlock + 900n : latest;

    const logs = await publicClient.getLogs({
      address: BOARD_ADDRESS,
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
    saveState(state);
  } catch (err) {
    console.warn("[autoMine scan]", (err as Error).message);
  }
}

async function tick() {
  if (isTicking) return;
  isTicking = true;
  try {
    await scanAutoMiners();

    const board = await publicClient.readContract({
      address: BOARD_ADDRESS,
      abi: BOARD_ABI,
      functionName: "getCurrentBoard",
    });

    const [roundId, startTime, endTime, , totalDeployed] = board;
    const latestBlock = await publicClient.getBlock();
    const now = latestBlock.timestamp;

    // 1. Execute Auto-Mine if miners configured and round not ended
    if (state.autoMiners.length > 0 && lastAutoMineRound !== roundId && (startTime === 0n || now < endTime)) {
      console.log(`[Round #${roundId}] Executing Auto-Mine for ${state.autoMiners.length} miners...`);
      const tx = await walletClient.writeContract({
        address: BOARD_ADDRESS,
        abi: BOARD_ABI,
        functionName: "executeAutoMine",
        args: [state.autoMiners],
      });
      await publicClient.waitForTransactionReceipt({ hash: tx });
      lastAutoMineRound = roundId;
      console.log(`[Round #${roundId}] Auto-Mine tx: ${tx}`);
    }

    // 2. Settle round when timer expires
    if (startTime > 0n && now >= endTime) {
      const nextSeed = randomSeed();
      const nextSeedHash = keccak256(nextSeed);
      console.log(`[Round #${roundId}] Settling round (totalDeployed=${totalDeployed} wei)...`);

      const tx = await walletClient.writeContract({
        address: BOARD_ADDRESS,
        abi: BOARD_ABI,
        functionName: "resetRound",
        args: [state.currentSeed, nextSeedHash],
      });
      const receipt = await publicClient.waitForTransactionReceipt({ hash: tx });
      if (receipt.status !== "success") {
        throw new Error(`resetRound tx reverted: ${tx}`);
      }

      state.currentSeed = nextSeed;
      saveState(state);
      console.log(`[Round #${roundId}] Settled! tx=${tx}`);
    }

    // 3. Trigger Buyback & Burn if treasury balance >= threshold and router configured
    if (TREASURY_ADDRESS) {
      const bal = await publicClient.getBalance({ address: TREASURY_ADDRESS });
      if (bal >= BUYBACK_THRESHOLD_ETH) {
        const router = await publicClient.readContract({
          address: TREASURY_ADDRESS,
          abi: TREASURY_ABI,
          functionName: "swapRouter",
        });
        if (router !== "0x0000000000000000000000000000000000000000") {
          console.log(`[Treasury] Executing buyback with ${bal} wei...`);
          const tx = await walletClient.writeContract({
            address: TREASURY_ADDRESS,
            abi: TREASURY_ABI,
            functionName: "executeBuyback",
            args: [0n, 0n],
          });
          await publicClient.waitForTransactionReceipt({ hash: tx });
          console.log(`[Treasury] Buyback & Burn complete! tx=${tx}`);
        }
      }
    }
  } catch (err) {
    console.error("[tick error]", (err as Error).message);
  } finally {
    isTicking = false;
  }
}

console.log(`PYRE Keeper Bot started on ${inkChain.name} (${CHAIN_ID}) as ${account.address}`);
console.log(`Board: ${BOARD_ADDRESS}`);
setInterval(tick, POLL_MS);
tick();
