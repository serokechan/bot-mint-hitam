import { formatEther, parseEther } from "ethers";

import type { AppConfig, WatchCollection } from "./config";
import type { Logger } from "./logger";
import { getLivePublicStage, type MintTransaction, type OpenSeaClient } from "./opensea";

export type BotCycleOptions = {
  config: AppConfig;
  client: OpenSeaClient;
  logger: Logger;
  dryRun: boolean;
  minterAddress: string;
  sendTransaction(transaction: MintTransaction): Promise<string>;
  mintedSlugs: Set<string>;
  now?: Date;
};

type RunBotOptions = BotCycleOptions & {
  sleep?(ms: number): Promise<void>;
};

function maxPriceWei(collection: WatchCollection): bigint {
  return parseEther(String(collection.maxPriceEth));
}

async function processCollection(collection: WatchCollection, options: BotCycleOptions): Promise<void> {
  if (!collection.enabled) {
    options.logger.info("collection disabled", { slug: collection.slug });
    return;
  }

  if (options.mintedSlugs.has(collection.slug)) {
    options.logger.info("collection already minted in this session", {
      slug: collection.slug,
    });
    return;
  }

  options.logger.info("checking collection", {
    slug: collection.slug,
    chain: collection.chain,
  });

  const drop = await options.client.getDropDetails(collection.slug, collection.chain);
  const liveStage = getLivePublicStage(drop, options.now);

  if (!liveStage) {
    options.logger.info("no live public mint", { slug: collection.slug });
    return;
  }

  const limitWei = maxPriceWei(collection);

  if (liveStage.priceWei > limitWei) {
    options.logger.warn("mint blocked by max price", {
      slug: collection.slug,
      priceEth: formatEther(liveStage.priceWei),
      maxPriceEth: collection.maxPriceEth,
    });
    return;
  }

  if (options.dryRun) {
    options.logger.info("dry-run mint preview", {
      slug: collection.slug,
      quantity: collection.quantity,
      priceEth: formatEther(liveStage.priceWei),
    });
    return;
  }

  const transaction = await options.client.getMintTransaction({
    slug: collection.slug,
    chain: collection.chain,
    minter: options.minterAddress,
    quantity: collection.quantity,
  });

  const totalLimitWei = limitWei * BigInt(collection.quantity);

  if (transaction.value > totalLimitWei) {
    options.logger.warn("mint blocked by total price", {
      slug: collection.slug,
      transactionValueEth: formatEther(transaction.value),
      maxTotalEth: formatEther(totalLimitWei),
    });
    return;
  }

  const hash = await options.sendTransaction(transaction);
  options.mintedSlugs.add(collection.slug);

  options.logger.info("mint submitted", {
    slug: collection.slug,
    quantity: collection.quantity,
    hash,
  });
}

export async function runBotCycle(options: BotCycleOptions): Promise<void> {
  for (const collection of options.config.collections) {
    try {
      await processCollection(collection, options);
    } catch (error) {
      options.logger.error("collection processing failed", {
        slug: collection.slug,
        reason: error instanceof Error ? error.message : String(error),
      });
    }
  }
}

export async function runBot(options: RunBotOptions): Promise<void> {
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  while (true) {
    await runBotCycle(options);
    options.logger.info("poll cycle complete", {
      sleepingMs: options.config.pollIntervalMs,
    });
    await sleep(options.config.pollIntervalMs);
  }
}
