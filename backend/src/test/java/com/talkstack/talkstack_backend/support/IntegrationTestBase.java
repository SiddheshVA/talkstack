package com.talkstack.talkstack_backend.support;

import com.talkstack.talkstack_backend.entity.User;
import com.talkstack.talkstack_backend.entity.enums.CefrLevel;
import com.talkstack.talkstack_backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.time.LocalDate;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * Full Spring context on H2 with the scripted fake AI. Every test starts with an empty database, an
 * empty AI script and the clock at {@link TestClockConfig#START}.
 */
@SpringBootTest
@ActiveProfiles("test")
public abstract class IntegrationTestBase {

    protected static final JsonMapper JSON = JsonMapper.builder().build();
    private static final AtomicInteger USER_SEQ = new AtomicInteger();

    @Autowired
    private WebApplicationContext context;
    @Autowired
    protected FakeAiModelGateway ai;
    @Autowired
    protected TestClockConfig.MutableClock clock;
    @Autowired
    protected JdbcTemplate jdbc;
    @Autowired
    protected UserRepository userRepository;

    protected MockMvc mvc;

    @BeforeEach
    void resetState() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        ai.reset();
        clock.reset();
        for (String table : new String[] {"mistakes", "session_messages", "user_daily_words", "level_assessments",
                "practice_sessions", "words", "users"}) {
            jdbc.update("delete from " + table);
        }
    }

    protected LocalDate today() {
        return LocalDate.now(clock);
    }

    /** A registered user and their JWT. */
    public record TestUser(String email, String token) {
        public User entity(UserRepository repository) {
            return repository.findByEmail(email).orElseThrow();
        }
    }

    protected TestUser register() throws Exception {
        String email = "user" + USER_SEQ.incrementAndGet() + "@example.com";
        JsonNode body = json(postJson("/api/auth/register", null, Map.of(
                "name", "Test User", "email", email, "password", "Password123")).andReturn());
        return new TestUser(email, body.get("token").asString());
    }

    protected TestUser registerWithLevel(CefrLevel level) throws Exception {
        TestUser user = register();
        User entity = user.entity(userRepository);
        entity.setCurrentLevel(level);
        userRepository.save(entity);
        return user;
    }

    protected ResultActions postJson(String url, TestUser user, Object body) throws Exception {
        MockHttpServletRequestBuilder request = post(url).contentType(MediaType.APPLICATION_JSON)
                .content(body == null ? "" : JSON.writeValueAsString(body));
        return mvc.perform(withAuth(request, user));
    }

    protected ResultActions postEmpty(String url, TestUser user) throws Exception {
        return mvc.perform(withAuth(post(url), user));
    }

    protected ResultActions getJson(String url, TestUser user) throws Exception {
        return mvc.perform(withAuth(get(url), user));
    }

    protected static JsonNode json(MvcResult result) throws Exception {
        return JSON.readTree(result.getResponse().getContentAsString());
    }

    private static MockHttpServletRequestBuilder withAuth(MockHttpServletRequestBuilder request, TestUser user) {
        return user == null ? request : request.header("Authorization", "Bearer " + user.token());
    }
}
