package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.UserDailyWord;
import com.talkstack.talkstack_backend.entity.Word;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import com.talkstack.talkstack_backend.entity.enums.DailyWordStatus;
import com.talkstack.talkstack_backend.entity.enums.WordCategory;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record DailyWordResponse(
        Long id,
        String word,
        String meaning,
        String exampleSentence,
        CefrLevel level,
        WordCategory category,
        LocalDate assignedDate,
        DailyWordStatus status,
        String userSentence,
        LocalDateTime learnedAt
) {
    public static DailyWordResponse from(UserDailyWord dailyWord) {
        Word word = dailyWord.getWord();
        return new DailyWordResponse(
                dailyWord.getId(),
                word.getWord(),
                word.getMeaning(),
                word.getExampleSentence(),
                word.getLevel(),
                word.getCategory(),
                dailyWord.getAssignedDate(),
                dailyWord.getStatus(),
                dailyWord.getUserSentence(),
                dailyWord.getLearnedAt()
        );
    }
}
