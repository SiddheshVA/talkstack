package com.talkstack.talkstack_backend.dto;

public record AuthResponse(
        String token,
        UserResponse user
) {
}
