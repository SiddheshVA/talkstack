package com.talkstack.talkstack_backend.ai;

import com.talkstack.talkstack_backend.entity.enums.AiProvider;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * The ordered model chain for each AI task, parsed from talkstack.ai.chains.* at startup.
 * Startup fails if a chain is missing, empty or names an unknown provider.
 */
@Slf4j
@Component
public class AiModelChains {

    private final Map<AiTask, List<AiModelRef>> chains = new EnumMap<>(AiTask.class);

    public AiModelChains(AiProperties properties) {
        if (properties.chains() == null || properties.providers() == null) {
            throw new IllegalStateException("talkstack.ai.providers.* and talkstack.ai.chains.* must be configured");
        }
        for (AiTask task : AiTask.values()) {
            List<String> entries = properties.chains().get(task.name().toLowerCase(Locale.ROOT));
            if (entries == null || entries.isEmpty()) {
                throw new IllegalStateException("Missing model chain talkstack.ai.chains." + task.name().toLowerCase(Locale.ROOT));
            }
            List<AiModelRef> refs = new ArrayList<>();
            for (String entry : entries) {
                refs.add(parse(entry.trim(), properties));
            }
            chains.put(task, List.copyOf(refs));
            log.info("AI chain {}: {}", task, refs.stream().map(AiModelRef::label).toList());
        }
    }

    public List<AiModelRef> forTask(AiTask task) {
        return chains.get(task);
    }

    // "provider:model" or "provider:model@effort"; model names may contain "/" (e.g. openai/gpt-oss-120b)
    static AiModelRef parse(String entry, AiProperties properties) {
        int colon = entry.indexOf(':');
        if (colon <= 0 || colon == entry.length() - 1) {
            throw new IllegalStateException("Invalid model chain entry '" + entry + "', expected provider:model[@effort]");
        }
        String providerKey = entry.substring(0, colon).trim().toLowerCase(Locale.ROOT);
        String rest = entry.substring(colon + 1).trim();
        String effort = null;
        int at = rest.lastIndexOf('@');
        if (at > 0) {
            effort = rest.substring(at + 1).trim();
            rest = rest.substring(0, at).trim();
        }
        if (!properties.providers().containsKey(providerKey)) {
            throw new IllegalStateException("Model chain entry '" + entry + "' uses unknown provider '" + providerKey + "'");
        }
        return new AiModelRef(providerKey, AiProvider.valueOf(providerKey.toUpperCase(Locale.ROOT)), rest,
                effort == null || effort.isBlank() ? null : effort);
    }
}
