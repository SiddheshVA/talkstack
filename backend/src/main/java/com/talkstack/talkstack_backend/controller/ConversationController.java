package com.talkstack.talkstack_backend.controller;

import com.talkstack.talkstack_backend.dto.ConversationDetailResponse;
import com.talkstack.talkstack_backend.dto.ConversationEndResponse;
import com.talkstack.talkstack_backend.dto.ConversationListItem;
import com.talkstack.talkstack_backend.dto.ConversationMessageRequest;
import com.talkstack.talkstack_backend.dto.ConversationStartRequest;
import com.talkstack.talkstack_backend.dto.ConversationStartResponse;
import com.talkstack.talkstack_backend.dto.ConversationTopicsResponse;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import com.talkstack.talkstack_backend.dto.ConversationTurnResponse;
import com.talkstack.talkstack_backend.dto.PageResponse;
import com.talkstack.talkstack_backend.service.ConversationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/conversations")
@RequiredArgsConstructor
public class ConversationController {

    private final ConversationService conversationService;

    /** Suggested topics for a level (default: the user's level). Declared before /{id}, which it would match. */
    @GetMapping("/topics")
    public ConversationTopicsResponse topics(@AuthenticationPrincipal UserDetails principal,
                                             @RequestParam(required = false) CefrLevel level) {
        return conversationService.topics(principal.getUsername(), level);
    }

    @PostMapping("/start")
    public ResponseEntity<ConversationStartResponse> start(@AuthenticationPrincipal UserDetails principal,
                                                           @Valid @RequestBody(required = false) ConversationStartRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(conversationService.start(principal.getUsername(), request));
    }

    @PostMapping("/{id}/messages")
    public ConversationTurnResponse sendMessage(@AuthenticationPrincipal UserDetails principal,
                                                @PathVariable Long id,
                                                @Valid @RequestBody ConversationMessageRequest request) {
        return conversationService.sendMessage(principal.getUsername(), id, request);
    }

    @PostMapping("/{id}/end")
    public ConversationEndResponse end(@AuthenticationPrincipal UserDetails principal, @PathVariable Long id) {
        return conversationService.end(principal.getUsername(), id);
    }

    @GetMapping("/{id}")
    public ConversationDetailResponse get(@AuthenticationPrincipal UserDetails principal, @PathVariable Long id) {
        return conversationService.get(principal.getUsername(), id);
    }

    @GetMapping
    public PageResponse<ConversationListItem> list(@AuthenticationPrincipal UserDetails principal,
                                                   @RequestParam(defaultValue = "0") int page,
                                                   @RequestParam(defaultValue = "20") int size) {
        return conversationService.list(principal.getUsername(), page, size);
    }
}
