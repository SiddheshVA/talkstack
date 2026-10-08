package com.talkstack.talkstack_backend.exception;

public class AiUnavailableException extends RuntimeException {

    public AiUnavailableException() {
        super("The AI service is temporarily unavailable. Please try again shortly.");
    }
}
