import { parseUnits } from "ethers";

import type { GasConfig, GasPreset } from "./config";

const GAS_PRESETS: Record<GasPreset, { maxFeePerGasGwei: number; maxPriorityFeePerGasGwei: number }> = {
  slow: { maxFeePerGasGwei: 15, maxPriorityFeePerGasGwei: 1 },
  normal: { maxFeePerGasGwei: 25, maxPriorityFeePerGasGwei: 2 },
  fast: { maxFeePerGasGwei: 40, maxPriorityFeePerGasGwei: 3 },
  turbo: { maxFeePerGasGwei: 60, maxPriorityFeePerGasGwei: 5 },
};

export function resolveGasOverrides(config: GasConfig) {
  if (config.mode === "auto") {
    return {};
  }

  const values = config.mode === "manual" ? config : GAS_PRESETS[config.preset];

  return {
    maxFeePerGas: parseUnits(String(values.maxFeePerGasGwei), "gwei"),
    maxPriorityFeePerGas: parseUnits(String(values.maxPriorityFeePerGasGwei), "gwei"),
    ...(config.mode === "manual" && config.gasLimit !== undefined ? { gasLimit: config.gasLimit } : {}),
  };
}

export function describeGasConfig(config: GasConfig) {
  if (config.mode === "auto") {
    return { mode: "auto" as const };
  }

  if (config.mode === "manual") {
    return {
      mode: "manual" as const,
      maxFeePerGasGwei: config.maxFeePerGasGwei,
      maxPriorityFeePerGasGwei: config.maxPriorityFeePerGasGwei,
      ...(config.gasLimit !== undefined ? { gasLimit: config.gasLimit } : {}),
    };
  }

  return {
    mode: "preset" as const,
    preset: config.preset,
    ...GAS_PRESETS[config.preset],
  };
}
