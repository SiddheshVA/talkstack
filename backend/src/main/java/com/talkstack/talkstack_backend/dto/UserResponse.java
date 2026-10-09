package com.talkstack.talkstack_backend.dto;

import com.talkstack.talkstack_backend.entity.User;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import org.jspecify.annotations.Nullable;

public record UserResponse(
        Long id,
        String name,
        String email,
        @Nullable CefrLevel currentLevel,
        @Nullable String targetRole,
        int currentStreak
) {
    public static UserResponse from(User user) {
        return new UserResponse(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.getCurrentLevel(),
                user.getTargetRole(),
                user.getCurrentStreak()
        );
    }
}
