import { describe, expect, mock, test } from "bun:test";

import { runBotCycle } from "../src/bot";
import type { AppConfig } from "../src/config";
import type { Logger } from "../src/logger";
import type { MintTransaction, OpenSeaClient } from "../src/opensea";

function createLoggerSink() {
  const lines: string[] = [];
  const logger: Logger = {
    info(message, context) {
      lines.push(`INFO ${message} ${JSON.stringify(context ?? {})}`);
    },
    warn(message, context) {
      lines.push(`WARN ${message} ${JSON.stringify(context ?? {})}`);
    },
    error(message, context) {
      lines.push(`ERROR ${message} ${JSON.stringify(context ?? {})}`);
    },
  };

  return { lines, logger };
}

function createConfig(maxPriceEth = 0.03): AppConfig {
  return {
    pollIntervalMs: 15_000,
    rpcUrl: "https://eth.example",
    gas: {
      mode: "auto",
    },
    collections: [
      {
        slug: "golden-mane-garden",
        chain: "ethereum",
        enabled: true,
        maxPriceEth,
        quantity: 1,
      },
    ],
  };
}

function createClient(transaction?: MintTransaction): OpenSeaClient {
  return {
    assertAvailable: mock(async () => {}),
    getDropDetails: mock(async () => ({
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
    })),
    getMintTransaction: mock(async () => {
      if (!transaction) {
        throw new Error("unexpected mint");
      }

      return transaction;
    }),
  };
}

describe("runBotCycle", () => {
  test("logs dry-run previews without submitting a transaction", async () => {
    const { logger, lines } = createLoggerSink();
    const client = createClient();
    const sendTransaction = mock(async () => {
      throw new Error("should not send");
    });

    await runBotCycle({
      config: createConfig(),
      client,
      logger,
      dryRun: true,
      minterAddress: "0x000000000000000000000000000000000000dEaD",
      sendTransaction,
      mintedSlugs: new Set(),
      now: new Date("2026-04-17T12:00:00Z"),
    });

    expect(lines.some((line) => line.includes("dry-run mint preview"))).toBe(true);
    expect(sendTransaction).not.toHaveBeenCalled();
  });

  test("blocks mints above the configured max price", async () => {
    const { logger, lines } = createLoggerSink();
    const client = createClient();
    const sendTransaction = mock(async () => "0xhash");

    await runBotCycle({
      config: createConfig(0.001),
      client,
      logger,
      dryRun: false,
      minterAddress: "0x000000000000000000000000000000000000dEaD",
      sendTransaction,
      mintedSlugs: new Set(),
      now: new Date("2026-04-17T12:00:00Z"),
    });

    expect(lines.some((line) => line.includes("mint blocked by max price"))).toBe(true);
    expect(sendTransaction).not.toHaveBeenCalled();
  });

  test("submits live mints when price is within the cap", async () => {
    const { logger, lines } = createLoggerSink();
    const client = createClient({
      to: "0x00005ea00ac477b1030ce78506496e8c2de24bf5",
      data: "0x1234",
      value: 1500000000000000n,
      chain: "ethereum",
    });
    const sendTransaction = mock(async () => "0xtransactionhash");

    await runBotCycle({
      config: createConfig(0.03),
      client,
      logger,
      dryRun: false,
      minterAddress: "0x000000000000000000000000000000000000dEaD",
      sendTransaction,
      mintedSlugs: new Set(),
      now: new Date("2026-04-17T12:00:00Z"),
    });

    expect(sendTransaction).toHaveBeenCalledTimes(1);
    expect(lines.some((line) => line.includes("mint submitted"))).toBe(true);
  });

  test("blocks mint transactions that exceed the total spend cap", async () => {
    const { logger, lines } = createLoggerSink();
    const client = createClient({
      to: "0x00005ea00ac477b1030ce78506496e8c2de24bf5",
      data: "0x1234",
      value: 4000000000000000n,
      chain: "ethereum",
    });
    const sendTransaction = mock(async () => "0xtransactionhash");
    const config = createConfig(0.0015);
    config.collections[0]!.quantity = 2;

    await runBotCycle({
      config,
      client,
      logger,
      dryRun: false,
      minterAddress: "0x000000000000000000000000000000000000dEaD",
      sendTransaction,
      now: new Date("2026-04-17T12:00:00Z"),
      mintedSlugs: new Set(),
    });

    expect(lines.some((line) => line.includes("mint blocked by total price"))).toBe(true);
    expect(sendTransaction).not.toHaveBeenCalled();
  });

  test("does not submit the same collection twice once minted", async () => {
    const { logger } = createLoggerSink();
    const client = createClient({
      to: "0x00005ea00ac477b1030ce78506496e8c2de24bf5",
      data: "0x1234",
      value: 1500000000000000n,
      chain: "ethereum",
    });
    const sendTransaction = mock(async () => "0xtransactionhash");
    const mintedSlugs = new Set<string>();
    const options = {
      config: createConfig(0.03),
      client,
      logger,
      dryRun: false,
      minterAddress: "0x000000000000000000000000000000000000dEaD",
      sendTransaction,
      now: new Date("2026-04-17T12:00:00Z"),
      mintedSlugs,
    };

    await runBotCycle(options);
    await runBotCycle(options);

    expect(sendTransaction).toHaveBeenCalledTimes(1);
  });
});
