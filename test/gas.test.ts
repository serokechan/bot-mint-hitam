import { describe, expect, test } from "bun:test";
import { parseUnits } from "ethers";

import { resolveGasOverrides } from "../src/gas";

describe("resolveGasOverrides", () => {
  test("returns empty overrides for auto mode", () => {
    expect(resolveGasOverrides({ mode: "auto" })).toEqual({});
  });

  test("converts manual gwei values to wei", () => {
    expect(
      resolveGasOverrides({
        mode: "manual",
        maxFeePerGasGwei: 25,
        maxPriorityFeePerGasGwei: 2,
        gasLimit: 300_000,
      })
    ).toEqual({
      maxFeePerGas: parseUnits("25", "gwei"),
      maxPriorityFeePerGas: parseUnits("2", "gwei"),
      gasLimit: 300_000,
    });
  });

  test("maps preset mode to fixed values", () => {
    expect(resolveGasOverrides({ mode: "preset", preset: "fast" })).toEqual({
      maxFeePerGas: parseUnits("40", "gwei"),
      maxPriorityFeePerGas: parseUnits("3", "gwei"),
    });
  });
});
