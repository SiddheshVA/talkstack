package com.talkstack.talkstack_backend.controller;

import com.talkstack.talkstack_backend.dto.LevelAssessmentResponse;
import com.talkstack.talkstack_backend.dto.LevelTestResultResponse;
import com.talkstack.talkstack_backend.dto.LevelTestStartResponse;
import com.talkstack.talkstack_backend.dto.LevelTestSubmitRequest;
import com.talkstack.talkstack_backend.service.LevelTestService;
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
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/level-test")
@RequiredArgsConstructor
public class LevelTestController {

    private final LevelTestService levelTestService;

    @PostMapping("/start")
    public ResponseEntity<LevelTestStartResponse> start(@AuthenticationPrincipal UserDetails principal) {
        return ResponseEntity.status(HttpStatus.CREATED).body(levelTestService.start(principal.getUsername()));
    }

    @PostMapping("/{sessionId}/submit")
    public LevelTestResultResponse submit(@AuthenticationPrincipal UserDetails principal,
                                          @PathVariable Long sessionId,
                                          @Valid @RequestBody LevelTestSubmitRequest request) {
        return levelTestService.submit(principal.getUsername(), sessionId, request);
    }

    @GetMapping("/history")
    public List<LevelAssessmentResponse> history(@AuthenticationPrincipal UserDetails principal) {
        return levelTestService.history(principal.getUsername());
    }
}
