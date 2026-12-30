import { defineChain, type Address } from "viem";
import { createConfig, fallback, http } from "wagmi";
import { injected, walletConnect } from "wagmi/connectors";

export const inkSepolia = defineChain({
  id: 763373,
  name: "Ink Sepolia",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://rpc-gel-sepolia.inkonchain.com"] },
  },
  blockExplorers: {
    default: { name: "Ink Explorer", url: "https://explorer-sepolia.inkonchain.com" },
  },
  testnet: true,
});

export const inkMainnet = defineChain({
  id: 57073,
  name: "Ink",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://rpc-gel.inkonchain.com"] },
  },
  blockExplorers: {
    default: { name: "Ink Explorer", url: "https://explorer.inkonchain.com" },
  },
});

export const ACTIVE_CHAIN =
  process.env.NEXT_PUBLIC_CHAIN === "mainnet" ? inkMainnet : inkSepolia;

export const CONTRACTS = {
  token: (process.env.NEXT_PUBLIC_PYRE_TOKEN || "0x0000000000000000000000000000000000000000") as Address,
  board: (process.env.NEXT_PUBLIC_PYRE_BOARD || "0x0000000000000000000000000000000000000000") as Address,
  staking: (process.env.NEXT_PUBLIC_PYRE_STAKING || "0x0000000000000000000000000000000000000000") as Address,
  treasury: (process.env.NEXT_PUBLIC_PYRE_TREASURY || "0x0000000000000000000000000000000000000000") as Address,
};

export const IS_DEPLOYED =
  CONTRACTS.board !== "0x0000000000000000000000000000000000000000";

const wcProjectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID;

export const wagmiConfig = createConfig({
  chains: [inkMainnet, inkSepolia],
  connectors: wcProjectId
    ? [
        injected(),
        walletConnect({
          projectId: wcProjectId,
          showQrModal: true,
          metadata: {
            name: "PYRE Protocol",
            description: "5x5 Grid Mining & Deflationary Store of Value on Ink",
            url: "https://pyreminer.com",
            icons: ["https://pyreminer.com/brand/pyre-icon.png"],
          },
        }),
      ]
    : [injected()],
  transports: {
    [inkMainnet.id]: fallback([
      http("https://rpc-gel.inkonchain.com", { timeout: 6000 }),
      http("https://rpc-qnd.inkonchain.com", { timeout: 6000 }),
      http("https://ink.drpc.org", { timeout: 6000 }),
    ]),
    [inkSepolia.id]: http("https://rpc-gel-sepolia.inkonchain.com"),
  },
});
