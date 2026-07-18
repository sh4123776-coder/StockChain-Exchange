#!/bin/sh
set -eu
if echo "${SPRING_PROFILES_ACTIVE:-}" | grep -q fabric; then
  echo "Waiting for Hyperledger Fabric enrollment material..."
  until [ -s "${FABRIC_CLIENT_CERT}" ] && [ -s "${FABRIC_CLIENT_KEY}" ] && [ -s "${FABRIC_TLS_CERT}" ]; do sleep 2; done
fi
exec java -XX:MaxRAMPercentage=75 -jar /app/app.jar
