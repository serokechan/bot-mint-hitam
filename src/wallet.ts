import { existsSync } from "node:fs";
import { JsonRpcProvider, Wallet } from "ethers";

import type { GasConfig } from "./config";
import { resolveGasOverrides } from "./gas";
import type { MintTransaction } from "./opensea";

type WalletLike = {
  sendTransaction(request: Record<string, unknown>): Promise<{ hash: string }>;
};

type CreateTransactionSenderOptions = {
  createWallet?(rpcUrl: string, privateKey: string): WalletLike;
};

export function parsePrivateKey(text: string): string {
  const privateKey = text.trim();

  if (!privateKey) {
    throw new Error("pk.txt is empty");
  }

  if (!privateKey.startsWith("0x")) {
    throw new Error("pk.txt must contain a 0x-prefixed private key");
  }

  if (!/^0x[0-9a-fA-F]{64}$/.test(privateKey)) {
    throw new Error("pk.txt must contain a 32-byte hex private key");
  }

  return privateKey;
}

export async function loadPrivateKey(filePath = "pk.txt"): Promise<string> {
  if (!existsSync(filePath)) {
    throw new Error(`Missing private key file: ${filePath}`);
  }

  return parsePrivateKey(await Bun.file(filePath).text());
}

export function getWalletAddress(privateKey: string): string {
  return new Wallet(privateKey).address;
}

export function createTransactionSender(
  rpcUrl: string,
  privateKey: string,
  gasConfig: GasConfig,
  options: CreateTransactionSenderOptions = {}
) {
  const wallet =
    options.createWallet?.(rpcUrl, privateKey) ?? new Wallet(privateKey, new JsonRpcProvider(rpcUrl));
  const gasOverrides = resolveGasOverrides(gasConfig);

  return async function sendTransaction(transaction: MintTransaction): Promise<string> {
    const response = await wallet.sendTransaction({
      to: transaction.to,
      data: transaction.data,
      value: transaction.value,
      ...gasOverrides,
    });

    return response.hash;
  };
}

export async function assertEthereumRpc(
  rpcUrl: string,
  getChainId: (rpcUrl: string) => Promise<bigint> = async (url) => {
    const provider = new JsonRpcProvider(url);
    const network = await provider.getNetwork();
    return network.chainId;
  }
): Promise<void> {
  const chainId = await getChainId(rpcUrl);

  if (chainId !== 1n) {
    throw new Error(`rpcUrl must point to Ethereum mainnet (chainId 1), received ${chainId}`);
  }
}
