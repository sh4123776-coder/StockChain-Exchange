package com.stockchain.exchange.funding;

import com.stockchain.exchange.common.ApiException;
import com.stockchain.exchange.common.DomainTypes.ParticipantStatus;
import com.stockchain.exchange.common.DomainTypes.ParticipantType;
import com.stockchain.exchange.identity.Participant;
import com.stockchain.exchange.identity.ParticipantRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class ClientAccountProvisioner {
    private final ParticipantRepository participants;
    private final ClientProfileRepository profiles;
    private final ClientCashAccountRepository clientAccounts;
    private final BankClientMoneyAccountRepository clientMoneyAccounts;
    private final SettlementAccountRepository settlementAccounts;
    private final String currency;

    public ClientAccountProvisioner(ParticipantRepository participants, ClientProfileRepository profiles,
                                    ClientCashAccountRepository clientAccounts,
                                    BankClientMoneyAccountRepository clientMoneyAccounts,
                                    SettlementAccountRepository settlementAccounts,
                                    @Value("${stockchain.currency:TND}") String currency) {
        this.participants = participants;
        this.profiles = profiles;
        this.clientAccounts = clientAccounts;
        this.clientMoneyAccounts = clientMoneyAccounts;
        this.settlementAccounts = settlementAccounts;
        this.currency = currency;
    }

    public void provisionClient(Participant client, String bankId) {
        Participant bank = participants.findById(bankId)
            .orElseThrow(() -> ApiException.notFound("BANK_NOT_FOUND", "Banque sélectionnée introuvable."));
        if (bank.getType() != ParticipantType.BANK || bank.getStatus() != ParticipantStatus.ACTIVE) {
            throw ApiException.conflict("BANK_NOT_AVAILABLE", "Cette banque ne peut pas recevoir de nouveaux clients.");
        }
        provisionBank(bank);
        profiles.save(new ClientProfile(client, bank));
        clientAccounts.save(new ClientCashAccount(client, bank, currency));
    }

    public void provisionBank(Participant bank) {
        if (bank.getType() != ParticipantType.BANK) return;
        if (clientMoneyAccounts.findByBankId(bank.getId()).isEmpty()) {
            clientMoneyAccounts.save(new BankClientMoneyAccount(bank, currency));
        }
        if (settlementAccounts.findByBankId(bank.getId()).isEmpty()) {
            settlementAccounts.save(new SettlementAccount(bank, currency));
        }
    }
}
