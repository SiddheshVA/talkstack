package com.talkstack.talkstack_backend;

import com.talkstack.talkstack_backend.ai.AiModelChains;
import com.talkstack.talkstack_backend.ai.AiModelGateway;
import com.talkstack.talkstack_backend.ai.AiTask;
import com.talkstack.talkstack_backend.support.FakeAiModelGateway;
import com.talkstack.talkstack_backend.support.IntegrationTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.assertj.core.api.Assertions.assertThat;

class TalkstackBackendApplicationTests extends IntegrationTestBase {

    @Autowired
    private AiModelGateway gateway;
    @Autowired
    private AiModelChains chains;

    @Test
    void contextLoadsWithFakeAiAndConfiguredChains() {
        // No real model calls are possible in tests
        assertThat(gateway).isInstanceOf(FakeAiModelGateway.class);
        for (AiTask task : AiTask.values()) {
            assertThat(chains.forTask(task)).hasSizeGreaterThanOrEqualTo(2);
        }
        assertThat(chains.forTask(AiTask.CONVERSATION).get(1).reasoningEffort()).isEqualTo("none");
    }
}
