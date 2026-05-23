import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { http } from "viem";
import { mainnet } from "viem/chains";
import { arcTestnet } from "./arc";

const projectId =
  process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ||
  "arcgive-dev"; // fallback so dev still boots without WC; mobile won't connect

/**
 * Mainnet is included so we can resolve ENS names without forcing the user
 * to switch chains. ARC remains the only chain users transact on; ENS reads
 * happen quietly in the background via the mainnet transport.
 */
export const wagmiConfig = getDefaultConfig({
  appName: "ArcGive",
  projectId,
  chains: [arcTestnet, mainnet],
  transports: {
    [arcTestnet.id]: http(arcTestnet.rpcUrls.default.http[0]),
    [mainnet.id]: http("https://cloudflare-eth.com"),
  },
  ssr: true,
});
