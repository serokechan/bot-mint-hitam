import { describe, expect, test } from "bun:test";

import { assertEthereumRpc, loadPrivateKey, parsePrivateKey } from "../src/wallet";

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
