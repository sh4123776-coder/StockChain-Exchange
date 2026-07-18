package com.stockchain.exchange.ledger;

import io.grpc.ChannelCredentials;
import io.grpc.Grpc;
import io.grpc.ManagedChannel;
import io.grpc.TlsChannelCredentials;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import org.hyperledger.fabric.client.Contract;
import org.hyperledger.fabric.client.Gateway;
import org.hyperledger.fabric.client.Hash;
import org.hyperledger.fabric.client.Network;
import org.hyperledger.fabric.client.identity.Identities;
import org.hyperledger.fabric.client.identity.Identity;
import org.hyperledger.fabric.client.identity.Signer;
import org.hyperledger.fabric.client.identity.Signers;
import org.hyperledger.fabric.client.identity.X509Identity;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("fabric")
public class FabricProofPublisher implements ProofPublisher, DisposableBean {
    private final ManagedChannel channel;
    private final Gateway gateway;
    private final Contract contract;

    public FabricProofPublisher(@Value("${stockchain.fabric.endpoint:peer0.regulator.stockchain.local:7051}") String endpoint,
                                @Value("${stockchain.fabric.override-authority:peer0.regulator.stockchain.local}") String authority,
                                @Value("${stockchain.fabric.msp-id:RegulatorMSP}") String mspId,
                                @Value("${stockchain.fabric.tls-cert}") Path tlsCert,
                                @Value("${stockchain.fabric.client-cert}") Path clientCert,
                                @Value("${stockchain.fabric.client-key}") Path clientKey,
                                @Value("${stockchain.fabric.channel:stockchain}") String channelName,
                                @Value("${stockchain.fabric.chaincode:transaction-proof}") String chaincodeName) throws Exception {
        ChannelCredentials credentials = TlsChannelCredentials.newBuilder().trustManager(tlsCert.toFile()).build();
        channel = Grpc.newChannelBuilder(endpoint, credentials).overrideAuthority(authority).build();
        X509Certificate certificate = Identities.readX509Certificate(Files.newBufferedReader(clientCert));
        PrivateKey privateKey = Identities.readPrivateKey(Files.newBufferedReader(clientKey));
        Identity identity = new X509Identity(mspId, certificate);
        Signer signer = Signers.newPrivateKeySigner(privateKey);
        gateway = Gateway.newInstance().identity(identity).signer(signer).hash(Hash.SHA256).connection(channel).connect();
        Network network = gateway.getNetwork(channelName);
        contract = network.getContract(chaincodeName);
    }

    @Override
    public SubmissionResult submit(String tradeId, String payload, String payloadHash) throws Exception {
        byte[] result = contract.submitTransaction("CreateTradeProof", tradeId, payload, payloadHash);
        return new SubmissionResult(new String(result, StandardCharsets.UTF_8));
    }

    @Override
    public boolean verify(String tradeId, String payloadHash) throws Exception {
        byte[] result = contract.evaluateTransaction("VerifyTradeProof", tradeId, payloadHash);
        return Boolean.parseBoolean(new String(result, StandardCharsets.UTF_8));
    }

    @Override
    public void destroy() { gateway.close(); channel.shutdownNow(); }
}

