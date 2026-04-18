import { existsSync } from "node:fs";

export type SupportedChain = "ethereum";
export type GasMode = "auto" | "manual" | "preset";
export type GasPreset = "slow" | "normal" | "fast" | "turbo";

export type AutoGasConfig = {
  mode: "auto";
};

export type ManualGasConfig = {
  mode: "manual";
  maxFeePerGasGwei: number;
  maxPriorityFeePerGasGwei: number;
  gasLimit?: number;
};

export type PresetGasConfig = {
  mode: "preset";
  preset: GasPreset;
};

export type GasConfig = AutoGasConfig | ManualGasConfig | PresetGasConfig;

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
  gas: GasConfig;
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

function hasOnlyKeys(value: Record<string, unknown>, allowedKeys: string[], message: string): void {
  for (const key of Object.keys(value)) {
    assert(allowedKeys.includes(key), message);
  }
}

function assertPositiveNumber(value: unknown, message: string): asserts value is number {
  assert(typeof value === "number" && Number.isFinite(value) && value > 0, message);
}

function parseGasConfig(value: unknown): GasConfig {
  assert(value && typeof value === "object", "watchlist.json: gas is required");

  const gas = value as Record<string, unknown>;

  assert(typeof gas.mode === "string" && gas.mode.length > 0, "watchlist.json: gas.mode is required");

  if (gas.mode === "auto") {
    hasOnlyKeys(gas, ["mode"], "watchlist.json: gas.mode \"auto\" does not allow extra fields");
    return { mode: "auto" };
  }

  if (gas.mode === "manual") {
    hasOnlyKeys(
      gas,
      ["mode", "maxFeePerGasGwei", "maxPriorityFeePerGasGwei", "gasLimit"],
      "watchlist.json: gas.mode \"manual\" only allows maxFeePerGasGwei, maxPriorityFeePerGasGwei, and optional gasLimit"
    );
    assertPositiveNumber(
      gas.maxFeePerGasGwei,
      'watchlist.json: gas.maxFeePerGasGwei is required when gas.mode is "manual"'
    );
    assertPositiveNumber(
      gas.maxPriorityFeePerGasGwei,
      'watchlist.json: gas.maxPriorityFeePerGasGwei is required when gas.mode is "manual"'
    );
    assert(
      gas.maxPriorityFeePerGasGwei <= gas.maxFeePerGasGwei,
      'watchlist.json: gas.maxPriorityFeePerGasGwei must be <= gas.maxFeePerGasGwei when gas.mode is "manual"'
    );

    if (gas.gasLimit !== undefined) {
      assert(
        typeof gas.gasLimit === "number" && Number.isInteger(gas.gasLimit) && gas.gasLimit > 0,
        'watchlist.json: gas.gasLimit must be a positive integer when gas.mode is "manual"'
      );
    }

    return {
      mode: "manual",
      maxFeePerGasGwei: gas.maxFeePerGasGwei,
      maxPriorityFeePerGasGwei: gas.maxPriorityFeePerGasGwei,
      gasLimit: gas.gasLimit as number | undefined,
    };
  }

  if (gas.mode === "preset") {
    hasOnlyKeys(gas, ["mode", "preset"], 'watchlist.json: gas.mode "preset" only allows preset');
    assert(
      gas.preset === "slow" || gas.preset === "normal" || gas.preset === "fast" || gas.preset === "turbo",
      'watchlist.json: gas.preset must be one of slow, normal, fast, turbo when gas.mode is "preset"'
    );

    return {
      mode: "preset",
      preset: gas.preset,
    };
  }

  throw new Error('watchlist.json: gas.mode must be one of auto, manual, preset');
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
    gas: parseGasConfig(config.gas),
    collections: config.collections.map(parseCollection),
  };
}

export async function loadConfig(filePath = "watchlist.json", options: ParseOptions): Promise<AppConfig> {
  assert(existsSync(filePath), `Missing config file: ${filePath}`);
  const text = await Bun.file(filePath).text();
  return parseConfig(JSON.parse(text), options);
}
