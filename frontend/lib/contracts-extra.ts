import { arcGiveCommentsAbi } from "./arc-give-comments-abi";
import { arcGiveErc20Abi } from "./arc-give-erc20-abi";
import commentsDeployment from "./comments-deployment.json";
import eurcDeployment from "./eurc-deployment.json";

export const COMMENTS_ADDRESS = commentsDeployment.address as `0x${string}`;
export const EURC_GIVE_ADDRESS = eurcDeployment.address as `0x${string}`;
export const EURC_TOKEN_ADDRESS = eurcDeployment.token as `0x${string}`;
export const EURC_DECIMALS = eurcDeployment.tokenDecimals;
export const EURC_SYMBOL = eurcDeployment.tokenSymbol;

export const arcGiveComments = {
  address: COMMENTS_ADDRESS,
  abi: arcGiveCommentsAbi,
} as const;

export const arcGiveEurc = {
  address: EURC_GIVE_ADDRESS,
  abi: arcGiveErc20Abi,
} as const;

/** Minimal ERC-20 ABI for approve + balanceOf + allowance + decimals. */
export const erc20Abi = [
  {
    type: "function",
    name: "approve",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "value",   type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "allowance",
    stateMutability: "view",
    inputs: [
      { name: "owner",   type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "decimals",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
  {
    type: "function",
    name: "symbol",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "string" }],
  },
] as const;
