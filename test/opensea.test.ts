import { describe, expect, test } from "bun:test";

import { createOpenSeaClient, getLivePublicStage, resolveOpenSeaApiKey } from "../src/opensea";

describe("getLivePublicStage", () => {
  test("finds an active public sale stage and parses wei price", () => {
    const stage = getLivePublicStage(
      {
        collection_slug: "golden-mane-garden",
        chain: "ethereum",
        stages: [
          {
            stage_type: "public_sale",
            label: "Public stage",
            price: "1500000000000000",
            start_time: "2026-04-16T15:00:00Z",
            end_time: "2026-04-25T15:00:00Z",
          },
        ],
      },
      new Date("2026-04-17T12:00:00Z")
    );

    expect(stage).not.toBeNull();
    expect(stage?.priceWei).toBe(1500000000000000n);
  });

  test("ignores non-live public stages", () => {
    const stage = getLivePublicStage(
      {
        collection_slug: "golden-mane-garden",
        chain: "ethereum",
        stages: [
          {
            stage_type: "public_sale",
            label: "Public stage",
            price: "1500000000000000",
            start_time: "2026-04-20T15:00:00Z",
            end_time: "2026-04-25T15:00:00Z",
          },
        ],
      },
      new Date("2026-04-17T12:00:00Z")
    );

    expect(stage).toBeNull();
  });
});

describe("createOpenSeaClient", () => {
  test("requests mint transaction data with chain and minter", async () => {
    const calls: string[][] = [];
    const client = createOpenSeaClient({
      apiKey: "test-api-key",
      runCommand: async (args) => {
        calls.push(args);
        return {
          to: "0x00005ea00ac477b1030ce78506496e8c2de24bf5",
          data: "0x1234",
          value: "1500000000000000",
          chain: "ethereum",
        };
      },
    });

    const mint = await client.getMintTransaction({
      slug: "golden-mane-garden",
      chain: "ethereum",
      minter: "0x000000000000000000000000000000000000dEaD",
      quantity: 2,
    });

    expect(mint.value).toBe(1500000000000000n);
    expect(calls).toEqual([
      [
        "--chain",
        "ethereum",
        "drops",
        "mint",
        "golden-mane-garden",
        "--minter",
        "0x000000000000000000000000000000000000dEaD",
        "--quantity",
        "2",
      ],
    ]);
  });
});

describe("resolveOpenSeaApiKey", () => {
  test("prefers env api key over instant key creation", async () => {
    const createInstantKey = async () => {
      throw new Error("should not create instant key");
    };

    await expect(resolveOpenSeaApiKey("env-key", createInstantKey)).resolves.toEqual({
      apiKey: "env-key",
      source: "env",
    });
  });

  test("falls back to instant key creation when env key is missing", async () => {
    const createInstantKey = async () => "instant-key";

    await expect(resolveOpenSeaApiKey(undefined, createInstantKey)).resolves.toEqual({
      apiKey: "instant-key",
      source: "instant",
    });
  });
});
