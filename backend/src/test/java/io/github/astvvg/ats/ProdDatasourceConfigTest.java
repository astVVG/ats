package io.github.astvvg.ats;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

/** Loads only the configuration files of the prod profile, without starting the application. */
class ProdDatasourceConfigTest {

    private final ApplicationContextRunner runner =
            new ApplicationContextRunner()
                    .withInitializer(new ConfigDataApplicationContextInitializer())
                    .withPropertyValues("spring.profiles.active=prod");

    @Test
    void datasourceIsBuiltFromEnvironmentVariables() {
        runner.withPropertyValues(
                        "DB_HOST=mysql",
                        "DB_NAME=ats",
                        "DB_USER=ats_user",
                        "DB_PASSWORD=secret",
                        "JWT_SECRET=jwt",
                        "ADMIN_EMAIL=admin@example.com",
                        "ADMIN_PASSWORD=admin")
                .run(context -> {
                    var env = context.getEnvironment();
                    assertThat(env.getProperty("spring.datasource.url"))
                            .isEqualTo("jdbc:mysql://mysql:3306/ats");
                    assertThat(env.getProperty("spring.datasource.username")).isEqualTo("ats_user");
                    assertThat(env.getProperty("spring.jpa.hibernate.ddl-auto"))
                            .isEqualTo("validate");
                    assertThat(env.getProperty("spring.datasource.hikari.transaction-isolation"))
                            .isEqualTo("TRANSACTION_READ_COMMITTED");
                });
    }

    @Test
    void missingSecretsFailInsteadOfFallingBackToDefaults() {
        runner.withPropertyValues("DB_HOST=mysql", "DB_NAME=ats", "DB_USER=ats_user")
                .run(context ->
                        assertThatThrownBy(() ->
                                        context.getEnvironment()
                                                .getProperty("spring.datasource.password"))
                                .isInstanceOf(IllegalArgumentException.class));
    }
}
