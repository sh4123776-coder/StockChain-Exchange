package com.stockchain.exchange;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.stockchain.exchange.ledger.OutboxService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:stockchain-flow;MODE=Oracle;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
    "stockchain.demo.seed=true",
    "stockchain.outbox.poll-ms=600000"
})
@AutoConfigureMockMvc
class StockchainFlowIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired OutboxService outbox;

    @Test
    void completePrimaryMarketFlowIsAtomicIdempotentAndAnchored() throws Exception {
        String temporaryAdmin = login("admin@stockchain.tn", "Admin12345!");
        mvc.perform(get("/api/v1/admin/participants").header("Authorization", bearer(temporaryAdmin)))
            .andExpect(status().isForbidden()).andExpect(jsonPath("$.title").value("PASSWORD_CHANGE_REQUIRED"));
        String admin = changePassword(temporaryAdmin, "Admin12345!", "Admin-StockChain-2026!");
        String companyId = createOrganization(admin, "COMPANY", "Ateliers Valmont", "AV-001", "finance@ateliers-valmont.fr");
        String bankId = createOrganization(admin, "BANK", "Banque du Lac", "BL-001", "bank@stockchain.tn");

        mvc.perform(post("/api/v1/admin/participants/{id}/funding", bankId)
                .header("Authorization", bearer(admin)).contentType(MediaType.APPLICATION_JSON).content("{\"amount\":50000}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.balance").value(50000));

        String company = changePassword(login("finance@ateliers-valmont.fr", "ChangeMe123!"), "ChangeMe123!", "Valmont-StockChain-2026!");
        String instrumentId = readId(mvc.perform(post("/api/v1/company/instruments")
                .header("Authorization", bearer(company)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"symbol\":\"VALMT\",\"name\":\"Ateliers Valmont\",\"initialSupply\":1000,\"referencePrice\":10}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.availablePrimarySupply").value(1000)).andReturn().getResponse().getContentAsString());

        String offerId = readId(mvc.perform(post("/api/v1/offers")
                .header("Authorization", bearer(company)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"instrumentId\":\"" + instrumentId + "\",\"quantity\":500,\"unitPrice\":10}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.audience").value("BANK_ONLY")).andReturn().getResponse().getContentAsString());

        String bank = changePassword(login("bank@stockchain.tn", "ChangeMe123!"), "ChangeMe123!", "Bank-StockChain-2026!");
        String first = mvc.perform(post("/api/v1/offers/{id}/executions", offerId)
                .header("Authorization", bearer(bank)).header("Idempotency-Key", "jury-primary-purchase")
                .contentType(MediaType.APPLICATION_JSON).content("{\"quantity\":100}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.totalAmount").value(1000)).andReturn().getResponse().getContentAsString();
        String tradeId = readId(first);

        mvc.perform(post("/api/v1/offers/{id}/executions", offerId)
                .header("Authorization", bearer(bank)).header("Idempotency-Key", "jury-primary-purchase")
                .contentType(MediaType.APPLICATION_JSON).content("{\"quantity\":100}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(tradeId));

        mvc.perform(post("/api/v1/offers/{id}/executions", offerId)
                .header("Authorization", bearer(bank)).header("Idempotency-Key", "jury-primary-purchase")
                .contentType(MediaType.APPLICATION_JSON).content("{\"quantity\":101}"))
            .andExpect(status().isConflict()).andExpect(jsonPath("$.title").value("IDEMPOTENCY_KEY_REUSED"));

        mvc.perform(get("/api/v1/portfolio").header("Authorization", bearer(bank)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.cashBalance").value(49000))
            .andExpect(jsonPath("$.positions[0].quantity").value(100));

        outbox.publishDue();
        mvc.perform(get("/api/v1/trades/{id}", tradeId).header("Authorization", bearer(bank)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.ledgerStatus").value("CONFIRMED"))
            .andExpect(jsonPath("$.fabricTransactionId").value(org.hamcrest.Matchers.startsWith("local-")));

        mvc.perform(get("/api/v1/ledger/trades/{id}/verify", tradeId).header("Authorization", bearer(bank)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.valid").value(true));
    }

    private String createOrganization(String token, String type, String name, String registration, String email) throws Exception {
        String json = "{\"type\":\"" + type + "\",\"name\":\"" + name + "\",\"registrationCode\":\"" + registration
            + "\",\"email\":\"" + email + "\",\"temporaryPassword\":\"ChangeMe123!\"}";
        String response = mvc.perform(post("/api/v1/admin/organizations").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content(json))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return readId(response);
    }

    private String login(String email, String password) throws Exception {
        String response = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return mapper.readTree(response).get("accessToken").asText();
    }

    private String changePassword(String token, String currentPassword, String newPassword) throws Exception {
        String response = mvc.perform(post("/api/v1/auth/change-password")
                .header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":\"" + currentPassword + "\",\"newPassword\":\"" + newPassword + "\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.user.passwordChangeRequired").value(false))
            .andReturn().getResponse().getContentAsString();
        return mapper.readTree(response).get("accessToken").asText();
    }

    private String readId(String json) throws Exception { JsonNode node = mapper.readTree(json); return node.get("id").asText(); }
    private String bearer(String token) { return "Bearer " + token; }
}
