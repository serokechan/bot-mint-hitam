import { describe, expect, test } from "bun:test";
import { parseUnits } from "ethers";

import { assertEthereumRpc, createTransactionSender, loadPrivateKey, parsePrivateKey } from "../src/wallet";

describe("parsePrivateKey", () => {
  test("trims surrounding whitespace", () => {
    expect(parsePrivateKey(`  0x${"a".repeat(64)}  \n`)).toBe(`0x${"a".repeat(64)}`);
  });

  test("requires a 0x-prefixed key", () => {
    expect(() => parsePrivateKey("abc123")).toThrow("pk.txt must contain a 0x-prefixed private key");
  });

  test("requires a 32-byte hex key", () => {
    expect(() => parsePrivateKey("0x1234")).toThrow("pk.txt must contain a 32-byte hex private key");
  });
});

describe("loadPrivateKey", () => {
  test("loads a private key from disk", async () => {
    const file = Bun.file("/tmp/bot-mint-opensea-pk-test.txt");
    await Bun.write(file, `${"0x"}${"1".repeat(64)}\n`);

    await expect(loadPrivateKey(file.name)).resolves.toBe(`${"0x"}${"1".repeat(64)}`);
  });
});

describe("assertEthereumRpc", () => {
  test("accepts chain id 1", async () => {
    await expect(assertEthereumRpc("https://eth.example", async () => 1n)).resolves.toBeUndefined();
  });

  test("rejects non-mainnet chain ids", async () => {
    await expect(assertEthereumRpc("https://base.example", async () => 8453n)).rejects.toThrow(
      "rpcUrl must point to Ethereum mainnet (chainId 1), received 8453"
    );
  });
});

describe("createTransactionSender", () => {
  test("applies resolved gas overrides when broadcasting", async () => {
    const requests: Array<Record<string, unknown>> = [];
    const sendTransaction = createTransactionSender(
      "https://eth.example",
      `0x${"1".repeat(64)}`,
      { mode: "manual", maxFeePerGasGwei: 25, maxPriorityFeePerGasGwei: 2, gasLimit: 300_000 },
      {
        createWallet: () => ({
          sendTransaction: async (request: Record<string, unknown>) => {
            requests.push(request);
            return { hash: "0xhash" };
          },
        }),
      }
    );

    await expect(
      sendTransaction({
        to: "0x000000000000000000000000000000000000dEaD",
        data: "0x1234",
        value: 5n,
        chain: "ethereum",
      })
    ).resolves.toBe("0xhash");

    expect(requests).toEqual([
      {
        to: "0x000000000000000000000000000000000000dEaD",
        data: "0x1234",
        value: 5n,
        maxFeePerGas: parseUnits("25", "gwei"),
        maxPriorityFeePerGas: parseUnits("2", "gwei"),
        gasLimit: 300_000,
      },
    ]);
  });

  test("keeps provider-driven gas behavior in auto mode", async () => {
    const requests: Array<Record<string, unknown>> = [];
    const sendTransaction = createTransactionSender(
      "https://eth.example",
      `0x${"1".repeat(64)}`,
      { mode: "auto" },
      {
        createWallet: () => ({
          sendTransaction: async (request: Record<string, unknown>) => {
            requests.push(request);
            return { hash: "0xhash" };
          },
        }),
      }
    );

    await sendTransaction({
      to: "0x000000000000000000000000000000000000dEaD",
      data: "0x1234",
      value: 5n,
      chain: "ethereum",
    });

    expect(requests).toEqual([
      {
        to: "0x000000000000000000000000000000000000dEaD",
        data: "0x1234",
        value: 5n,
      },
    ]);
  });
});
