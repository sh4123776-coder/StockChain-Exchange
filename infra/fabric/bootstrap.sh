#!/usr/bin/env bash
set -euo pipefail
mkdir -p /artifacts/crypto /artifacts/system-genesis-block /artifacts/channel-artifacts
if [ ! -f /artifacts/crypto/.generated ]; then
  cryptogen generate --config=/network/crypto-config.yaml --output=/artifacts/crypto
  touch /artifacts/crypto/.generated
fi
configtxgen -configPath /network -profile StockChainGenesis -channelID system-channel -outputBlock /artifacts/system-genesis-block/genesis.block
configtxgen -configPath /network -profile StockChainChannel -channelID stockchain -outputCreateChannelTx /artifacts/channel-artifacts/stockchain.tx

