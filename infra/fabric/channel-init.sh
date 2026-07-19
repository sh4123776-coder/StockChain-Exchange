#!/usr/bin/env bash
set -euo pipefail
export FABRIC_CFG_PATH=/etc/hyperledger/fabric
export CORE_PEER_TLS_ENABLED=true
ORDERER_CA=/artifacts/crypto/ordererOrganizations/orderer.stockchain.local/orderers/orderer.orderer.stockchain.local/msp/tlscacerts/tlsca.orderer.stockchain.local-cert.pem
CHAINCODE_PACKAGE=/artifacts/transaction-proof.tgz
CHAINCODE_ID_FILE=/artifacts/transaction-proof.package-id

wait_for() { until bash -c "</dev/tcp/$1/$2" 2>/dev/null; do sleep 2; done; }
wait_for orderer.orderer.stockchain.local 7050
wait_for peer0.bank.stockchain.local 7051
wait_for peer0.company.stockchain.local 8051
wait_for peer0.regulator.stockchain.local 9051

set_peer() {
  local org=$1 port=$2 msp=$3
  export CORE_PEER_LOCALMSPID=$msp
  export CORE_PEER_ADDRESS=peer0.$org.stockchain.local:$port
  export CORE_PEER_MSPCONFIGPATH=/artifacts/crypto/peerOrganizations/$org.stockchain.local/users/Admin@$org.stockchain.local/msp
  export CORE_PEER_TLS_ROOTCERT_FILE=/artifacts/crypto/peerOrganizations/$org.stockchain.local/peers/peer0.$org.stockchain.local/tls/ca.crt
}

set_peer bank 7051 BankMSP
if ! peer channel getinfo -c stockchain >/dev/null 2>&1; then
  if [ ! -f /artifacts/channel-artifacts/stockchain.block ]; then
    peer channel create -o orderer.orderer.stockchain.local:7050 --ordererTLSHostnameOverride orderer.orderer.stockchain.local -c stockchain -f /artifacts/channel-artifacts/stockchain.tx --outputBlock /artifacts/channel-artifacts/stockchain.block --tls --cafile "$ORDERER_CA"
  fi
  peer channel join -b /artifacts/channel-artifacts/stockchain.block
fi
for spec in "company 8051 CompanyMSP" "regulator 9051 RegulatorMSP"; do
  read -r org port msp <<<"$spec"; set_peer "$org" "$port" "$msp"
  peer channel getinfo -c stockchain >/dev/null 2>&1 || peer channel join -b /artifacts/channel-artifacts/stockchain.block
done

if [ ! -f /artifacts/.anchors-configured ]; then
  for spec in "bank 7051 BankMSP" "company 8051 CompanyMSP" "regulator 9051 RegulatorMSP"; do
    read -r org port msp <<<"$spec"
    set_peer "$org" "$port" "$msp"
    ANCHOR_UPDATE=/artifacts/channel-artifacts/${msp}-anchors.tx
    configtxgen -configPath /network -profile StockChainChannel -channelID stockchain -asOrg "$msp" -outputAnchorPeersUpdate "$ANCHOR_UPDATE"
    peer channel update -o orderer.orderer.stockchain.local:7050 --ordererTLSHostnameOverride orderer.orderer.stockchain.local \
      -c stockchain -f "$ANCHOR_UPDATE" --tls --cafile "$ORDERER_CA"
  done
  touch /artifacts/.anchors-configured
fi

set_peer bank 7051 BankMSP
PACKAGE_DIR=$(mktemp -d)
printf '%s\n' '{"address":"chaincode-service:9999","dial_timeout":"10s","tls_required":false}' > "$PACKAGE_DIR/connection.json"
tar --sort=name --mtime='UTC 1970-01-01' --owner=0 --group=0 --numeric-owner -C "$PACKAGE_DIR" -cf - connection.json | gzip -n > "$PACKAGE_DIR/code.tar.gz"
printf '%s\n' '{"type":"ccaas","label":"transaction-proof_1.0"}' > "$PACKAGE_DIR/metadata.json"
tar --sort=name --mtime='UTC 1970-01-01' --owner=0 --group=0 --numeric-owner -C "$PACKAGE_DIR" -cf - metadata.json code.tar.gz | gzip -n > "$CHAINCODE_PACKAGE"
rm -rf "$PACKAGE_DIR"
PACKAGE_ID=$(peer lifecycle chaincode calculatepackageid "$CHAINCODE_PACKAGE")
printf '%s' "$PACKAGE_ID" > "$CHAINCODE_ID_FILE"
for spec in "bank 7051 BankMSP" "company 8051 CompanyMSP" "regulator 9051 RegulatorMSP"; do
  read -r org port msp <<<"$spec"; set_peer "$org" "$port" "$msp"
  peer lifecycle chaincode queryinstalled | grep -Fq "$PACKAGE_ID" || peer lifecycle chaincode install "$CHAINCODE_PACKAGE"
done
POLICY="OutOf(2, 'BankMSP.peer', 'CompanyMSP.peer', 'RegulatorMSP.peer')"
for spec in "bank 7051 BankMSP" "company 8051 CompanyMSP" "regulator 9051 RegulatorMSP"; do
  read -r org port msp <<<"$spec"; set_peer "$org" "$port" "$msp"
  if ! peer lifecycle chaincode queryapproved --channelID stockchain --name transaction-proof --sequence 1 >/dev/null 2>&1; then
    peer lifecycle chaincode approveformyorg -o orderer.orderer.stockchain.local:7050 --ordererTLSHostnameOverride orderer.orderer.stockchain.local --channelID stockchain --name transaction-proof --version 1.0 --package-id "$PACKAGE_ID" --sequence 1 --signature-policy "$POLICY" --tls --cafile "$ORDERER_CA"
  fi
done
set_peer regulator 9051 RegulatorMSP
if ! peer lifecycle chaincode querycommitted --channelID stockchain --name transaction-proof >/dev/null 2>&1; then
  peer lifecycle chaincode commit -o orderer.orderer.stockchain.local:7050 --ordererTLSHostnameOverride orderer.orderer.stockchain.local --channelID stockchain --name transaction-proof --version 1.0 --sequence 1 --signature-policy "$POLICY" --tls --cafile "$ORDERER_CA" \
    --peerAddresses peer0.bank.stockchain.local:7051 --tlsRootCertFiles /artifacts/crypto/peerOrganizations/bank.stockchain.local/peers/peer0.bank.stockchain.local/tls/ca.crt \
    --peerAddresses peer0.company.stockchain.local:8051 --tlsRootCertFiles /artifacts/crypto/peerOrganizations/company.stockchain.local/peers/peer0.company.stockchain.local/tls/ca.crt \
    --peerAddresses peer0.regulator.stockchain.local:9051 --tlsRootCertFiles /artifacts/crypto/peerOrganizations/regulator.stockchain.local/peers/peer0.regulator.stockchain.local/tls/ca.crt
fi
touch /artifacts/.network-ready
