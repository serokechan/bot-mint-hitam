import { spawn } from "bun";

type SupportedChain = "ethereum";

export type DropStage = {
  stage_type?: string;
  label?: string;
  price?: string;
  start_time?: string;
  end_time?: string;
};

export type DropDetails = {
  collection_slug?: string;
  chain?: string;
  stages?: DropStage[];
  is_minting?: boolean;
};

export type LivePublicStage = {
  stage: DropStage;
  priceWei: bigint;
};

export type MintTransaction = {
  to: string;
  data: string;
  value: bigint;
  chain: SupportedChain;
};

type CommandRunner = (args: string[]) => Promise<unknown>;

export type OpenSeaClient = {
  assertAvailable(): Promise<void>;
  getDropDetails(slug: string, chain: SupportedChain): Promise<DropDetails>;
  getMintTransaction(input: { slug: string; chain: SupportedChain; minter: string; quantity: number }): Promise<MintTransaction>;
};

type CreateOpenSeaClientOptions = {
  apiKey: string;
  runCommand?: CommandRunner;
};

function assertSupportedChain(chain: string): asserts chain is SupportedChain {
  if (chain !== "ethereum") {
    throw new Error(`Unsupported chain: ${chain}`);
  }
}

async function defaultRunCommand(args: string[], apiKey: string): Promise<unknown> {
  const proc = spawn(["opensea", "--api-key", apiKey, ...args], {
    stdout: "pipe",
    stderr: "pipe",
  });

  const stdout = await new Response(proc.stdout).text();
  const stderr = await new Response(proc.stderr).text();
  const exitCode = await proc.exited;

  if (exitCode !== 0) {
    throw new Error(`OpenSea CLI failed (${exitCode}): ${stderr.trim() || stdout.trim()}`);
  }

  return stdout.trim() ? JSON.parse(stdout) : null;
}

export function createOpenSeaClient(options: CreateOpenSeaClientOptions): OpenSeaClient {
  const runCommand = options.runCommand ?? ((args) => defaultRunCommand(args, options.apiKey));

  return {
    async assertAvailable() {
      await runCommand(["health"]);
    },
    async getDropDetails(slug, chain) {
      assertSupportedChain(chain);
      return (await runCommand(["--chain", chain, "drops", "get", slug])) as DropDetails;
    },
    async getMintTransaction({ slug, chain, minter, quantity }) {
      assertSupportedChain(chain);
      const response = await runCommand([
        "--chain",
        chain,
        "drops",
        "mint",
        slug,
        "--minter",
        minter,
        "--quantity",
        String(quantity),
      ]);

      const payload = response as Record<string, unknown>;

      if (typeof payload.to !== "string" || typeof payload.data !== "string" || typeof payload.value !== "string" || payload.chain !== "ethereum") {
        throw new Error(`Unexpected mint transaction payload for slug "${slug}"`);
      }

      return {
        to: payload.to,
        data: payload.data,
        value: BigInt(payload.value),
        chain: payload.chain,
      };
    },
  };
}

export function getLivePublicStage(drop: DropDetails, now = new Date()): LivePublicStage | null {
  const nowMs = now.getTime();

  for (const stage of drop.stages ?? []) {
    if (stage.stage_type !== "public_sale" || typeof stage.price !== "string") {
      continue;
    }

    const startsAt = stage.start_time ? new Date(stage.start_time).getTime() : Number.NEGATIVE_INFINITY;
    const endsAt = stage.end_time ? new Date(stage.end_time).getTime() : Number.POSITIVE_INFINITY;

    if (Number.isNaN(startsAt) || Number.isNaN(endsAt) || nowMs < startsAt || nowMs >= endsAt) {
      continue;
    }

    return {
      stage,
      priceWei: BigInt(stage.price),
    };
  }

  return null;
}

export async function createInstantApiKey(): Promise<string> {
  const response = await fetch("https://api.opensea.io/api/v2/auth/keys", {
    method: "POST",
  });

  if (!response.ok) {
    throw new Error(`Failed to create OpenSea API key: ${response.status}`);
  }

  const payload = await response.json() as { api_key?: string };

  if (!payload.api_key) {
    throw new Error("OpenSea API key response did not include api_key");
  }

  return payload.api_key;
}

export async function resolveOpenSeaApiKey(
  envApiKey: string | undefined,
  createApiKey: () => Promise<string> = createInstantApiKey
): Promise<{ apiKey: string; source: "env" | "instant" }> {
  const trimmedEnvApiKey = envApiKey?.trim();

  if (trimmedEnvApiKey) {
    return {
      apiKey: trimmedEnvApiKey,
      source: "env",
    };
  }

  return {
    apiKey: await createApiKey(),
    source: "instant",
  };
}
