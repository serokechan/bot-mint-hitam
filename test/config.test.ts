import { describe, expect, test } from "bun:test";

import { loadConfig, parseConfig } from "../src/config";

describe("parseConfig", () => {
  test("accepts dry-run config without rpcUrl", () => {
    const config = parseConfig(
      {
        pollIntervalMs: 15_000,
        collections: [
          {
            slug: "golden-mane-garden",
            chain: "ethereum",
            enabled: true,
            maxPriceEth: 0.03,
            quantity: 1,
          },
        ],
      },
      { requireRpcUrl: false }
    );

    expect(config.rpcUrl).toBeUndefined();
    expect(config.collections).toHaveLength(1);
  });

  test("requires rpcUrl in live mode", () => {
    expect(() =>
      parseConfig(
        {
          pollIntervalMs: 15_000,
          collections: [
            {
              slug: "golden-mane-garden",
              chain: "ethereum",
              enabled: true,
              maxPriceEth: 0.03,
              quantity: 1,
            },
          ],
        },
        { requireRpcUrl: true }
      )
    ).toThrow("watchlist.json: rpcUrl is required in live mode");
  });

  test("rejects unsupported chains for enabled collections", () => {
    expect(() =>
      parseConfig(
        {
          pollIntervalMs: 15_000,
          rpcUrl: "https://example.invalid",
          collections: [
            {
              slug: "some-drop",
              chain: "base",
              enabled: true,
              maxPriceEth: 0.03,
              quantity: 1,
            },
          ],
        },
        { requireRpcUrl: true }
      )
    ).toThrow('watchlist.json: collection "some-drop" must use chain "ethereum"');
  });

  test("rejects unsupported chains even when disabled", () => {
    expect(() =>
      parseConfig(
        {
          pollIntervalMs: 15_000,
          rpcUrl: "https://example.invalid",
          collections: [
            {
              slug: "some-drop",
              chain: "base",
              enabled: false,
              maxPriceEth: 0.03,
              quantity: 1,
            },
          ],
        },
        { requireRpcUrl: true }
      )
    ).toThrow('watchlist.json: collection "some-drop" must use chain "ethereum"');
  });

  test("loads config from disk", async () => {
    const file = Bun.file("/tmp/bot-mint-opensea-config-test.json");
    await Bun.write(
      file,
      JSON.stringify({
        pollIntervalMs: 20_000,
        rpcUrl: "https://eth.example",
        collections: [
          {
            slug: "golden-mane-garden",
            chain: "ethereum",
            enabled: true,
            maxPriceEth: 0.02,
            quantity: 2,
          },
        ],
      })
    );

    const config = await loadConfig(file.name, { requireRpcUrl: true });

    expect(config.pollIntervalMs).toBe(20_000);
    expect(config.rpcUrl).toBe("https://eth.example");
    expect(config.collections[0]?.quantity).toBe(2);
  });
});
