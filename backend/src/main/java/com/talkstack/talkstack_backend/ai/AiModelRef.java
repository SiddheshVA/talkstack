package com.talkstack.talkstack_backend.ai;

import com.talkstack.talkstack_backend.entity.enums.AiProvider;

/**
 * One entry of a model chain, e.g. {@code groq:openai/gpt-oss-120b} or {@code groq:qwen/qwen3.8-27b@none}.
 *
 * @param providerKey     provider key in talkstack.ai.providers.*
 * @param provider        the provider, as stored with graded results
 * @param model           model name sent to the provider
 * @param reasoningEffort optional reasoning effort (low / medium / high / none); null = provider default
 */
public record AiModelRef(
        String providerKey,
        AiProvider provider,
        String model,
        String reasoningEffort
) {
    /** "provider:model", used in logs. */
    public String label() {
        return providerKey + ":" + model + (reasoningEffort == null ? "" : "@" + reasoningEffort);
    }
}
