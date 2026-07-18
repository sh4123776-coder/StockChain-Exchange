package com.stockchain.exchange.common;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Contact;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    OpenAPI stockchainOpenApi() {
        return new OpenAPI().info(new Info()
            .title("API de StockChain Exchange")
            .description("API transactionnelle pour l’émission, la vente et la traçabilité des actions.")
            .version("1.0.0")
            .contact(new Contact().name("Équipe StockChain")));
    }
}
