package com.stockchain.exchange;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import jakarta.persistence.Entity;

@AnalyzeClasses(packages = "com.stockchain.exchange")
class ArchitectureTests {

    @ArchTest
    static final ArchRule lesEntitesNeDependentPasDeLaCoucheWeb = noClasses()
        .that().areAnnotatedWith(Entity.class)
        .should().dependOnClassesThat()
        .resideInAnyPackage("org.springframework.web..", "jakarta.servlet..");
}
