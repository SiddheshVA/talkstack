package com.talkstack.talkstack_backend.dto;

import java.time.LocalDate;
import java.util.List;

public record DailyWordsTodayResponse(
        LocalDate date,
        List<DailyWordResponse> words
) {
}
