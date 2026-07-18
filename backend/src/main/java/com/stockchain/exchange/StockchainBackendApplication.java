package com.stockchain.exchange;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class StockchainBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(StockchainBackendApplication.class, args);
	}

}
