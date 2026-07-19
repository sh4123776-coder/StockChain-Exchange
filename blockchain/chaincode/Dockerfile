FROM node:24.15-alpine AS build
WORKDIR /chaincode
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json ./
COPY src src
RUN npm run build

FROM node:24.15-alpine
WORKDIR /chaincode
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY --from=build /chaincode/dist dist
COPY chaincode-entrypoint.sh /chaincode/chaincode-entrypoint.sh
RUN chmod +x /chaincode/chaincode-entrypoint.sh
EXPOSE 9999
ENTRYPOINT ["/chaincode/chaincode-entrypoint.sh"]
