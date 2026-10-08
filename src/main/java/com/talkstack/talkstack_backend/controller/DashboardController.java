package com.talkstack.talkstack_backend.controller;

import com.talkstack.talkstack_backend.dto.dashboard.DashboardFluencyResponse;
import com.talkstack.talkstack_backend.dto.dashboard.DashboardInterviewsResponse;
import com.talkstack.talkstack_backend.dto.dashboard.DashboardMistakesResponse;
import com.talkstack.talkstack_backend.dto.dashboard.DashboardProgressResponse;
import com.talkstack.talkstack_backend.dto.dashboard.DashboardSummaryResponse;
import com.talkstack.talkstack_backend.dto.dashboard.DashboardWeakAreasResponse;
import com.talkstack.talkstack_backend.service.DashboardRange;
import com.talkstack.talkstack_backend.service.DashboardService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Personal dashboard (current user only). No AI calls. {@code range} is 30d (default), 90d or all.
 */
@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping("/summary")
    public DashboardSummaryResponse summary(@AuthenticationPrincipal UserDetails principal) {
        return dashboardService.summary(principal.getUsername());
    }

    @GetMapping("/progress")
    public DashboardProgressResponse progress(@AuthenticationPrincipal UserDetails principal,
                                              @RequestParam(defaultValue = "30d") String range) {
        return dashboardService.progress(principal.getUsername(), DashboardRange.parse(range));
    }

    @GetMapping("/mistakes")
    public DashboardMistakesResponse mistakes(@AuthenticationPrincipal UserDetails principal,
                                              @RequestParam(defaultValue = "30d") String range) {
        return dashboardService.mistakes(principal.getUsername(), DashboardRange.parse(range));
    }

    @GetMapping("/fluency")
    public DashboardFluencyResponse fluency(@AuthenticationPrincipal UserDetails principal,
                                            @RequestParam(defaultValue = "30d") String range) {
        return dashboardService.fluency(principal.getUsername(), DashboardRange.parse(range));
    }

    @GetMapping("/interviews")
    public DashboardInterviewsResponse interviews(@AuthenticationPrincipal UserDetails principal) {
        return dashboardService.interviews(principal.getUsername());
    }

    @GetMapping("/weak-areas")
    public DashboardWeakAreasResponse weakAreas(@AuthenticationPrincipal UserDetails principal) {
        return dashboardService.weakAreas(principal.getUsername());
    }
}
