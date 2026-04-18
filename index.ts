import { runBot } from "./src/bot";
import { loadConfig } from "./src/config";
import { describeGasConfig } from "./src/gas";
import { logger } from "./src/logger";
import { createOpenSeaClient, resolveOpenSeaApiKey } from "./src/opensea";
import { assertEthereumRpc, createTransactionSender, getWalletAddress, loadPrivateKey } from "./src/wallet";

const dryRun = process.argv.includes("--dry-run");

async function main() {
  const config = await loadConfig("watchlist.json", {
    requireRpcUrl: !dryRun,
  });
  const { apiKey, source } = await resolveOpenSeaApiKey(process.env.OPENSEA_API_KEY);

  logger.info("opensea api key source selected", {
    source,
  });

  const client = createOpenSeaClient({ apiKey });

  await client.assertAvailable();

  logger.info("watchlist loaded", {
    collections: config.collections.length,
    pollIntervalMs: config.pollIntervalMs,
    dryRun,
    mode: "ethereum-only",
  });

  logger.info("gas mode selected", describeGasConfig(config.gas));

  if (dryRun) {
    logger.info("dry-run mode enabled");
    await runBot({
      config,
      client,
      logger,
      dryRun: true,
      minterAddress: "0x000000000000000000000000000000000000dEaD",
      sendTransaction: async () => {
        throw new Error("dry-run mode should not submit transactions");
      },
      mintedSlugs: new Set(),
    });
    return;
  }

  const privateKey = await loadPrivateKey();
  await assertEthereumRpc(config.rpcUrl as string);
  const minterAddress = getWalletAddress(privateKey);
  const sendTransaction = createTransactionSender(config.rpcUrl as string, privateKey, config.gas);

  logger.info("wallet loaded", {
    address: minterAddress,
  });

  await runBot({
    config,
    client,
    logger,
    dryRun: false,
    minterAddress,
    sendTransaction,
    mintedSlugs: new Set(),
  });
}

main().catch((error) => {
  logger.error("bot startup failed", {
    reason: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
});
