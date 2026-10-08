package com.talkstack.talkstack_backend.dto;

import java.util.List;

public record ConversationTurnResponse(
        String reply,
        List<CorrectionItem> corrections,
        List<String> fillerWords,
        List<String> dailyWordsUsed,
        int userMessagesLeft
) {
}
