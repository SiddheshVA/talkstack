package com.talkstack.talkstack_backend.controller;

import com.talkstack.talkstack_backend.dto.DailyWordResponse;
import com.talkstack.talkstack_backend.dto.DailyWordsTodayResponse;
import com.talkstack.talkstack_backend.dto.PageResponse;
import com.talkstack.talkstack_backend.dto.WordPracticeRequest;
import com.talkstack.talkstack_backend.dto.WordPracticeResponse;
import com.talkstack.talkstack_backend.entity.enums.DailyWordStatus;
import com.talkstack.talkstack_backend.service.DailyWordService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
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
@RequestMapping("/api/daily-words")
@RequiredArgsConstructor
public class DailyWordController {

    private final DailyWordService dailyWordService;

    @GetMapping("/today")
    public DailyWordsTodayResponse today(@AuthenticationPrincipal UserDetails principal) {
        return dailyWordService.today(principal.getUsername());
    }

    @PostMapping("/{id}/practice")
    public WordPracticeResponse practice(@AuthenticationPrincipal UserDetails principal,
                                         @PathVariable Long id,
                                         @Valid @RequestBody WordPracticeRequest request) {
        return dailyWordService.practice(principal.getUsername(), id, request);
    }

    @GetMapping("/history")
    public PageResponse<DailyWordResponse> history(@AuthenticationPrincipal UserDetails principal,
                                                   @RequestParam(required = false) DailyWordStatus status,
                                                   @RequestParam(defaultValue = "0") int page,
                                                   @RequestParam(defaultValue = "20") int size) {
        return dailyWordService.history(principal.getUsername(), status, page, size);
    }
}
