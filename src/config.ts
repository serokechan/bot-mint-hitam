import { existsSync } from "node:fs";

export type SupportedChain = "ethereum";

export type WatchCollection = {
  slug: string;
  chain: SupportedChain;
  enabled: boolean;
  maxPriceEth: number;
  quantity: number;
};

export type AppConfig = {
  pollIntervalMs: number;
  rpcUrl?: string;
  collections: WatchCollection[];
};

type ParseOptions = {
  requireRpcUrl: boolean;
};

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function parseCollection(value: unknown): WatchCollection {
  assert(value && typeof value === "object", "watchlist.json: collection entries must be objects");

  const collection = value as Record<string, unknown>;

  assert(typeof collection.slug === "string" && collection.slug.length > 0, "watchlist.json: collection slug must be a non-empty string");
  assert(typeof collection.chain === "string" && collection.chain.length > 0, "watchlist.json: collection chain must be a non-empty string");
  assert(typeof collection.enabled === "boolean", `watchlist.json: collection "${collection.slug}" must include enabled`);
  assert(typeof collection.maxPriceEth === "number" && collection.maxPriceEth >= 0, `watchlist.json: collection "${collection.slug}" must include maxPriceEth >= 0`);
  assert(typeof collection.quantity === "number" && Number.isInteger(collection.quantity) && collection.quantity > 0, `watchlist.json: collection "${collection.slug}" must include quantity as a positive integer`);

  if (collection.chain !== "ethereum") {
    throw new Error(`watchlist.json: collection "${collection.slug}" must use chain "ethereum"`);
  }

  return {
    slug: collection.slug,
    chain: "ethereum",
    enabled: collection.enabled,
    maxPriceEth: collection.maxPriceEth,
    quantity: collection.quantity,
  };
}

export function parseConfig(value: unknown, options: ParseOptions): AppConfig {
  assert(value && typeof value === "object", "watchlist.json: root value must be an object");

  const config = value as Record<string, unknown>;

  assert(typeof config.pollIntervalMs === "number" && config.pollIntervalMs >= 1000, "watchlist.json: pollIntervalMs must be a number >= 1000");

  if (options.requireRpcUrl) {
    assert(typeof config.rpcUrl === "string" && config.rpcUrl.length > 0, "watchlist.json: rpcUrl is required in live mode");
  } else if (config.rpcUrl !== undefined) {
    assert(typeof config.rpcUrl === "string" && config.rpcUrl.length > 0, "watchlist.json: rpcUrl must be a non-empty string when provided");
  }

  assert(Array.isArray(config.collections), "watchlist.json: collections must be an array");
  assert(config.collections.length > 0, "watchlist.json: collections must not be empty");

  return {
    pollIntervalMs: config.pollIntervalMs,
    rpcUrl: typeof config.rpcUrl === "string" ? config.rpcUrl : undefined,
    collections: config.collections.map(parseCollection),
  };
}

export async function loadConfig(filePath = "watchlist.json", options: ParseOptions): Promise<AppConfig> {
  assert(existsSync(filePath), `Missing config file: ${filePath}`);
  const text = await Bun.file(filePath).text();
  return parseConfig(JSON.parse(text), options);
}
