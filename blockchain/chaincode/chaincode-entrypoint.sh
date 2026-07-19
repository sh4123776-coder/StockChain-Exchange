#!/bin/sh
set -eu

until [ -s "${CHAINCODE_ID_FILE}" ]; do
  sleep 2
done

CHAINCODE_ID=$(cat "${CHAINCODE_ID_FILE}")
exec ./node_modules/.bin/fabric-chaincode-node server \
  --chaincode-address 0.0.0.0:9999 \
  --chaincode-id "${CHAINCODE_ID}" \
  --module-path /chaincode
