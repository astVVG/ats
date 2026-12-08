package io.github.astvvg.ats.common;

import com.fasterxml.jackson.databind.cfg.CoercionAction;
import com.fasterxml.jackson.databind.cfg.CoercionInputShape;
import com.fasterxml.jackson.databind.type.LogicalType;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Completes the strict JSON setup of {@code spring.jackson.*} in application.yml. The string
 * deserializer ignores ALLOW_COERCION_OF_SCALARS, so numbers and booleans sent to a text field are
 * rejected here instead of being turned into text.
 */
@Configuration(proxyBeanMethods = false)
class StrictJsonConfig {

    @Bean
    Jackson2ObjectMapperBuilderCustomizer rejectScalarsInTextFields() {
        return builder ->
                builder.postConfigurer(mapper ->
                        mapper.coercionConfigFor(LogicalType.Textual)
                                .setCoercion(CoercionInputShape.Integer, CoercionAction.Fail)
                                .setCoercion(CoercionInputShape.Float, CoercionAction.Fail)
                                .setCoercion(CoercionInputShape.Boolean, CoercionAction.Fail));
    }
}
