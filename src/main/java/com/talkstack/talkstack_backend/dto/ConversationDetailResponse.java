package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.SessionMessage;
import com.talkstack.talkstack_backend.entity.enums.MessageSender;

import java.time.LocalDateTime;
import java.util.List;

public record ConversationDetailResponse(
        ConversationSummaryResponse session,
        List<MessageItem> messages,
        List<CorrectionItem> corrections
) {
    public record MessageItem(
            MessageSender sender,
            String text,
            LocalDateTime createdAt
    ) {
        public static MessageItem from(SessionMessage message) {
            return new MessageItem(message.getSender(), message.getText(), message.getCreatedAt());
        }
    }
}
