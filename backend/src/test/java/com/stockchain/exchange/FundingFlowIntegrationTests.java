package com.stockchain.exchange;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:stockchain-funding;MODE=Oracle;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
    "stockchain.demo.seed=true",
    "stockchain.outbox.poll-ms=600000"
})
@AutoConfigureMockMvc
class FundingFlowIntegrationTests {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;

    @Test
    void clientMoneyRemainsSeparatedFromBankProprietaryCashAndMovesWithCustody() throws Exception {
        String admin = changePassword(login("admin@stockchain.tn", "Admin12345!"), "Admin12345!", "Admin-Funding-2026!");
        String bankOneId = createBank(admin, "Banque Horizon", "BH-101", "horizon@stockchain.tn");
        String bankTwoId = createBank(admin, "Banque Méridienne", "BM-102", "meridienne@stockchain.tn");

        mvc.perform(post("/api/v1/admin/banks/{id}/settlement-funding", bankOneId)
                .header("Authorization", bearer(admin)).contentType(MediaType.APPLICATION_JSON).content("{\"amount\":5000}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.balance").value(5000));

        String registration = mvc.perform(post("/api/v1/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Claire Martin\",\"email\":\"claire.martin@example.fr\",\"password\":\"Claire-Compte-2026!\",\"bankId\":\"" + bankOneId + "\"}"))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String client = mapper.readTree(registration).get("accessToken").asText();

        String fundingId = readId(mvc.perform(post("/api/v1/funding/requests")
                .header("Authorization", bearer(client)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"type\":\"DEPOSIT\",\"amount\":1000}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING"))
            .andReturn().getResponse().getContentAsString());

        String bankOne = changePassword(login("horizon@stockchain.tn", "ChangeMe123!"), "ChangeMe123!", "Horizon-Banque-2026!");
        mvc.perform(post("/api/v1/bank/funding-requests/{id}/approve", fundingId).header("Authorization", bearer(bankOne)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("APPROVED"));
        mvc.perform(get("/api/v1/funding/me").header("Authorization", bearer(client)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.availableBalance").value(1000))
            .andExpect(jsonPath("$.segregatedBankBalance").value(1000));
        mvc.perform(get("/api/v1/bank/funding-summary").header("Authorization", bearer(bankOne)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.proprietaryBalance").value(0))
            .andExpect(jsonPath("$.clientMoneyBalance").value(1000))
            .andExpect(jsonPath("$.settlementBalance").value(4000));

        mvc.perform(post("/api/v1/admin/participants/{id}/funding", mapper.readTree(registration).get("user").get("participantId").asText())
                .header("Authorization", bearer(admin)).contentType(MediaType.APPLICATION_JSON).content("{\"amount\":500}"))
            .andExpect(status().isForbidden()).andExpect(jsonPath("$.title").value("PROPRIETARY_FUNDING_FORBIDDEN"));

        String bankChangeId = readId(mvc.perform(post("/api/v1/bank-change-requests")
                .header("Authorization", bearer(client)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"targetBankId\":\"" + bankTwoId + "\"}"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING"))
            .andReturn().getResponse().getContentAsString());
        String bankTwo = changePassword(login("meridienne@stockchain.tn", "ChangeMe123!"), "ChangeMe123!", "Meridienne-Banque-2026!");
        mvc.perform(post("/api/v1/bank-change-requests/{id}/approve", bankChangeId).header("Authorization", bearer(bankTwo)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("APPROVED"));
        mvc.perform(get("/api/v1/funding/me").header("Authorization", bearer(client)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.bankId").value(bankTwoId))
            .andExpect(jsonPath("$.availableBalance").value(1000))
            .andExpect(jsonPath("$.segregatedBankBalance").value(1000));
    }

    private String createBank(String token, String name, String registration, String email) throws Exception {
        String body = "{\"type\":\"BANK\",\"name\":\"" + name + "\",\"registrationCode\":\"" + registration
            + "\",\"email\":\"" + email + "\",\"temporaryPassword\":\"ChangeMe123!\"}";
        return readId(mvc.perform(post("/api/v1/admin/organizations").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString());
    }

    private String login(String email, String password) throws Exception {
        String response = mvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\",\"password\":\"" + password + "\"}"))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return mapper.readTree(response).get("accessToken").asText();
    }

    private String changePassword(String token, String currentPassword, String newPassword) throws Exception {
        String response = mvc.perform(post("/api/v1/auth/change-password").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"currentPassword\":\"" + currentPassword + "\",\"newPassword\":\"" + newPassword + "\"}"))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return mapper.readTree(response).get("accessToken").asText();
    }

    private String readId(String json) throws Exception { return mapper.readTree(json).get("id").asText(); }
    private String bearer(String token) { return "Bearer " + token; }
}
