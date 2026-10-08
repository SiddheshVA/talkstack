package com.talkstack.talkstack_backend.controller;

import com.talkstack.talkstack_backend.dto.InterviewAnswerRequest;
import com.talkstack.talkstack_backend.dto.InterviewAnswerResponse;
import com.talkstack.talkstack_backend.dto.InterviewDetailResponse;
import com.talkstack.talkstack_backend.dto.InterviewEndResponse;
import com.talkstack.talkstack_backend.dto.InterviewListItem;
import com.talkstack.talkstack_backend.dto.InterviewStartRequest;
import com.talkstack.talkstack_backend.dto.InterviewStartResponse;
import com.talkstack.talkstack_backend.dto.PageResponse;
import com.talkstack.talkstack_backend.entity.enums.RoundType;
import com.talkstack.talkstack_backend.service.InterviewService;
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
@RequestMapping("/api/interviews")
@RequiredArgsConstructor
public class InterviewController {

    private final InterviewService interviewService;

    @PostMapping("/start")
    public ResponseEntity<InterviewStartResponse> start(@AuthenticationPrincipal UserDetails principal,
                                                        @Valid @RequestBody InterviewStartRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(interviewService.start(principal.getUsername(), request));
    }

    @PostMapping("/{id}/answers")
    public InterviewAnswerResponse answer(@AuthenticationPrincipal UserDetails principal,
                                         @PathVariable Long id,
                                         @Valid @RequestBody InterviewAnswerRequest request) {
        return interviewService.answer(principal.getUsername(), id, request);
    }

    @PostMapping("/{id}/end")
    public InterviewEndResponse end(@AuthenticationPrincipal UserDetails principal, @PathVariable Long id) {
        return interviewService.end(principal.getUsername(), id);
    }

    @GetMapping("/{id}")
    public InterviewDetailResponse get(@AuthenticationPrincipal UserDetails principal, @PathVariable Long id) {
        return interviewService.get(principal.getUsername(), id);
    }

    @GetMapping
    public PageResponse<InterviewListItem> list(@AuthenticationPrincipal UserDetails principal,
                                                @RequestParam(required = false) String role,
                                                @RequestParam(required = false) RoundType roundType,
                                                @RequestParam(defaultValue = "0") int page,
                                                @RequestParam(defaultValue = "20") int size) {
        return interviewService.list(principal.getUsername(), role, roundType, page, size);
    }
}
