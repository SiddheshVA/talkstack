package com.talkstack.talkstack_backend.controller;

import com.talkstack.talkstack_backend.ai.AiChatService;
import com.talkstack.talkstack_backend.ai.AiReply;
import com.talkstack.talkstack_backend.ai.SystemPrompts;
import com.talkstack.talkstack_backend.dto.AiTestRequest;
import com.talkstack.talkstack_backend.dto.AiTestResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

// TEMPORARY: manual test endpoint for the Groq -> Gemini fallback. Remove once real AI features exist.
@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class AiTestController {

    private final AiChatService aiChatService;

    @PostMapping("/test")
    public AiTestResponse test(@Valid @RequestBody AiTestRequest request) {
        AiReply reply = aiChatService.chat(SystemPrompts.TEST_COACH, request.message());
        return new AiTestResponse(reply.text(), reply.provider(), reply.model());
    }
}
