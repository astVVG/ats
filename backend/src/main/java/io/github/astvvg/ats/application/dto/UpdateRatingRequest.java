package io.github.astvvg.ats.application.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

@Schema(description = "An empty body {} is the same as a null rating and removes it.")
public record UpdateRatingRequest(
        @Schema(
                        nullable = true,
                        minimum = "1",
                        maximum = "5",
                        example = "4",
                        description =
                                "Whole number from 1 to 5; null or omitted removes the rating."
                                        + " Decimals and strings are rejected, never truncated.")
                @Min(1)
                @Max(5)
                Integer rating) {}
