import { defineChain } from "viem";

/**
 * ARC Testnet — Circle's stablecoin-native L1.
 * USDC is the native gas token (18 decimals at the native-balance interface,
 * 6 decimals via the ERC-20 interface at the canonical USDC address).
 */
export const arcTestnet = defineChain({
  id: 5042002,
  name: "Arc Testnet",
  nativeCurrency: {
    name: "USDC",
    symbol: "USDC",
    decimals: 18,
  },
  rpcUrls: {
    default: {
      http: ["https://rpc.testnet.arc.network"],
      webSocket: ["wss://rpc.testnet.arc.network"],
    },
  },
  blockExplorers: {
    default: {
      name: "Arcscan",
      url: "https://testnet.arcscan.app",
    },
  },
  testnet: true,
  contracts: {
    multicall3: {
      address: "0xcA11bde05977b3631167028862bE2a173976CA11",
    },
  },
});

/** Official USDC ERC-20 interface on Arc (6 decimals). */
export const USDC_ERC20_ADDRESS =
  "0x3600000000000000000000000000000000000000" as const;

export const ARC_FAUCET_URL = "https://faucet.circle.com";
export const ARC_DOCS_URL = "https://docs.arc.io";
