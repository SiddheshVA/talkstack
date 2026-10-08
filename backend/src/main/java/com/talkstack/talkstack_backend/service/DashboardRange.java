package com.talkstack.talkstack_backend.service;

import com.talkstack.talkstack_backend.exception.InvalidRequestException;

import java.time.LocalDate;

/**
 * Dashboard date ranges. 30d and 90d include today.
 */
public enum DashboardRange {
    D30("30d", 30),
    D90("90d", 90),
    ALL("all", 0);

    private final String value;
    private final int days;

    DashboardRange(String value, int days) {
        this.value = value;
        this.days = days;
    }

    public static DashboardRange parse(String value) {
        for (DashboardRange range : values()) {
            if (range.value.equalsIgnoreCase(value == null ? "" : value.trim())) {
                return range;
            }
        }
        throw new InvalidRequestException("range must be one of 30d, 90d or all");
    }

    /** First day of the range, or null for all time. */
    public LocalDate from(LocalDate today) {
        return days == 0 ? null : today.minusDays(days - 1L);
    }

    public String value() {
        return value;
    }
}
