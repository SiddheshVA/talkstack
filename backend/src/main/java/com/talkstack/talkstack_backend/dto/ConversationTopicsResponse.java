package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.enums.CefrLevel;

import java.util.List;

/** Suggested conversation topics for a CEFR level (the same list "Surprise me" picks from). */
public record ConversationTopicsResponse(
        CefrLevel level,
        List<String> topics
) {
}
