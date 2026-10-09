package com.talkstack.talkstack_backend.dto.dashboard;

import org.jspecify.annotations.Nullable;

import java.time.LocalDate;

/** One point of a per-day chart series: { date, value }. */
public record DatePoint(
        LocalDate date,
        @Nullable Double value
) {
}
