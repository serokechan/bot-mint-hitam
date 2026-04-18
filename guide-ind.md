# Panduan Bot Mint OpenSea

Bot ini adalah bot local-only untuk membantu memantau dan mint NFT dari OpenSea.

Bot akan:
- membaca target dari `watchlist.json`
- mengecek apakah `public_sale` sudah live
- membatasi harga mint dengan `maxPriceEth`
- mencetak log dengan timestamp
- mendukung mode simulasi dengan `--dry-run`

## Apa Itu `--dry-run`

`--dry-run` adalah mode simulasi.

Di mode ini, bot:
- tetap membaca config
- tetap mengecek collection
- tetap membaca stage mint
- tetap mendeteksi apakah public mint sudah live
- tetap mencetak log keputusan

Tetapi bot **tidak**:
- sign transaksi
- kirim transaksi
- mint NFT

Mode ini aman untuk testing sebelum live mint.

## Kebutuhan

- Bun
- global `@opensea/cli`
- Ethereum mainnet RPC
- OpenSea API key
- private key wallet

## Install

```bash
bun install
```

## Setup

### 1. Buat file `.env`

```env
OPENSEA_API_KEY=your_opensea_api_key
```

### 2. Buat file `pk.txt`

```text
0xyour_private_key_here
```

Catatan:
- jangan share private key
- jangan commit file ini
- wallet harus punya ETH untuk gas

### 3. Buat file `watchlist.json`

Contoh untuk free mint:

```json
{
  "pollIntervalMs": 3000,
  "rpcUrl": "https://eth-mainnet.g.alchemy.com/v2/YOUR_RPC_KEY",
  "gas": {
    "mode": "preset",
    "preset": "normal"
  },
  "collections": [
    {
      "slug": "theoremnft-official",
      "chain": "ethereum",
      "enabled": true,
      "maxPriceEth": 0,
      "quantity": 1
    }
  ]
}
```

Arti field:
- `pollIntervalMs`: interval cek dalam milidetik
- `rpcUrl`: RPC Ethereum mainnet
- `gas`: konfigurasi gas transaksi di level atas
- `gas.mode`: `auto`, `manual`, atau `preset`
- `gas.preset`: salah satu `slow`, `normal`, `fast`, `turbo` kalau `mode` adalah `preset`
- `gas.maxFeePerGasGwei`: wajib kalau `mode` adalah `manual`
- `gas.maxPriorityFeePerGasGwei`: wajib kalau `mode` adalah `manual`
- `gas.gasLimit`: opsional kalau `mode` adalah `manual`
- `slug`: slug collection OpenSea
- `chain`: harus `ethereum`
- `enabled`: aktif / nonaktif
- `maxPriceEth`: batas harga mint
- `quantity`: jumlah mint

Mode gas:
- `auto`: biarkan provider menentukan gas
- `manual`: pakai nilai `maxFeePerGasGwei` dan `maxPriorityFeePerGasGwei` yang kamu isi sendiri, plus `gasLimit` opsional
- `preset`: pakai preset bawaan

Nilai preset:
- `slow`: `15 / 1` gwei
- `normal`: `25 / 2` gwei
- `fast`: `40 / 3` gwei
- `turbo`: `60 / 5` gwei

## Cara Testing

### Jalankan test

```bash
bun test
```

### Jalankan typecheck

```bash
bun run check
```

### Jalankan simulasi

```bash
bun run index.ts --dry-run
```

Kalau mint belum live, biasanya log akan menampilkan:

```text
no live public mint
```

Kalau mint sudah kebaca, biasanya log akan menampilkan:

```text
dry-run mint preview
```

## Cara Pakai Saat Hari Mint

### Sebelum mint live

Jalankan 10-15 menit sebelum mint:

```bash
bun run index.ts --dry-run
```

Tujuannya:
- memastikan slug benar
- memastikan bot bisa mendeteksi public mint
- memastikan harga benar

### Saat mint live

Kalau dry-run sudah menunjukkan peluang mint dan target sudah sesuai, stop dry-run lalu jalankan live mode:

```bash
bun run index.ts
```

Mode live akan:
- load wallet
- build mint transaction
- sign transaction
- kirim transaction ke Ethereum

## Log Penting

- `opensea api key source selected source="env"`
  Bot memakai API key dari `.env`

- `watchlist loaded`
  Config berhasil dibaca

- `gas mode selected`
  Bot berhasil membaca mode gas yang dipilih dan, untuk `manual` atau `preset`, menampilkan nilai efektifnya

- `wallet loaded`
  Wallet siap dipakai live mode

- `checking collection`
  Bot sedang mengecek slug target

- `no live public mint`
  Public mint belum aktif

- `dry-run mint preview`
  Public mint terdeteksi, tapi belum kirim tx karena masih simulasi

- `mint blocked by max price`
  Harga stage di atas batas `maxPriceEth`

- `mint blocked by total price`
  Nilai transaksi final lebih tinggi dari batas yang diizinkan

- `mint submitted`
  Transaksi berhasil dikirim

## Konfigurasi Free Mint

Kalau hanya mau free mint, set:

```json
"maxPriceEth": 0
```

Artinya bot hanya akan lanjut jika:
- harga stage yang terdeteksi gratis
- `transaction.value` final juga `0`

Catatan:
- free mint tetap butuh ETH untuk gas

## Aturan Aman

- jangan jalankan 2 bot sekaligus
- jangan share `.env` dan `pk.txt`
- selalu test dulu dengan `--dry-run`
- jangan set `quantity` melebihi limit wallet
- live mode hanya dipakai saat benar-benar siap mint

## Troubleshooting

### Error `Failed to create OpenSea API key: 429`

Sekarang bot seharusnya memakai `OPENSEA_API_KEY` dari `.env` lebih dulu.

### Error `rpcUrl is required in live mode`

Isi `rpcUrl` di `watchlist.json`.

### Error `pk.txt must contain a 32-byte hex private key`

Isi private key salah format.

### Log `no live public mint`

Ini normal kalau mint belum live.

## Contoh Target Saat Ini

Bot saat ini sudah disiapkan untuk:

- slug: `theoremnft-official`
- chain: `ethereum`
- target harga public: `0.00 ETH`
- quantity: `1`
