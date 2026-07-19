#!/usr/bin/env bash
set -euo pipefail
mkdir -p /artifacts/crypto /artifacts/system-genesis-block /artifacts/channel-artifacts
if [ ! -f /artifacts/crypto/.generated ]; then
  cryptogen generate --config=/network/crypto-config.yaml --output=/artifacts/crypto
  touch /artifacts/crypto/.generated
fi
configtxgen -configPath /network -profile StockChainGenesis -channelID system-channel -outputBlock /artifacts/system-genesis-block/genesis.block
configtxgen -configPath /network -profile StockChainChannel -channelID stockchain -outputCreateChannelTx /artifacts/channel-artifacts/stockchain.tx

# Prépare uniquement l'identité nécessaire à la passerelle Java, avec des droits
# adaptés à l'utilisateur non privilégié du backend (UID 10001).
CLIENT_DIR=/artifacts/client/regulator
mkdir -p "${CLIENT_DIR}"
cp /artifacts/crypto/peerOrganizations/regulator.stockchain.local/peers/peer0.regulator.stockchain.local/tls/ca.crt "${CLIENT_DIR}/tls-ca.crt"
cp /artifacts/crypto/peerOrganizations/regulator.stockchain.local/users/Admin@regulator.stockchain.local/msp/signcerts/Admin@regulator.stockchain.local-cert.pem "${CLIENT_DIR}/client-cert.pem"
cp /artifacts/crypto/peerOrganizations/regulator.stockchain.local/users/Admin@regulator.stockchain.local/msp/keystore/priv_sk "${CLIENT_DIR}/client-key.pem"
chown -R 10001:10001 "${CLIENT_DIR}"
chmod 755 /artifacts/client "${CLIENT_DIR}"
chmod 644 "${CLIENT_DIR}/tls-ca.crt" "${CLIENT_DIR}/client-cert.pem"
chmod 600 "${CLIENT_DIR}/client-key.pem"
