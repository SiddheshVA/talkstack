package com.talkstack.talkstack_backend.dto.dashboard;

import java.time.LocalDate;

/** One point of a per-day chart series: { date, value }. */
public record DatePoint(
        LocalDate date,
        Double value
) {
}
