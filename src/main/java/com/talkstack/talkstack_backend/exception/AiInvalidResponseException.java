package com.talkstack.talkstack_backend.exception;

public class AiInvalidResponseException extends RuntimeException {

    public AiInvalidResponseException() {
        super("The AI returned an invalid response. Please try again.");
    }
}
