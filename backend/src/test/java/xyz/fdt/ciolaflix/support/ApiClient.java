package xyz.fdt.ciolaflix.support;

import java.util.LinkedHashMap;
import java.util.Map;
import jakarta.servlet.http.Cookie;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import xyz.fdt.ciolaflix.auth.Language;
import xyz.fdt.ciolaflix.auth.User;
import xyz.fdt.ciolaflix.auth.UserRepository;

/** Behaves like a browser: keeps cookies and copies XSRF-TOKEN into the header of writes. Every
 * response must honour the contract. */
public class ApiClient {

    private static final String PASSWORD = "correct horse";
    private static final String PASSWORD_HASH =
            PasswordEncoderFactories.createDelegatingPasswordEncoder().encode(PASSWORD);

    private final MockMvc mvc;
    private final Map<String, Cookie> cookies = new LinkedHashMap<>();

    public ApiClient(MockMvc mvc) {
        this.mvc = mvc;
    }

    /** A new regular user, already signed in. The API creates accounts only for administrators, so this one is written
     * to the database. */
    public ApiClient signedUp(String email) throws Exception {
        mvc.getDispatcherServlet().getWebApplicationContext().getBean(UserRepository.class)
                .save(new User(email, PASSWORD_HASH, "Ada", "Rossi", Language.IT));
        post("/auth/login", "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, PASSWORD))
                .andExpect(result -> {
                    if (result.getResponse().getStatus() != 200) {
                        throw new AssertionError(result.getResponse().getContentAsString());
                    }
                });
        return this;
    }

    public ResultActions get(String path) throws Exception {
        return send(HttpMethod.GET, path, null);
    }

    public ResultActions post(String path, String body) throws Exception {
        return send(HttpMethod.POST, path, body);
    }

    public ResultActions put(String path, String body) throws Exception {
        return send(HttpMethod.PUT, path, body);
    }

    public ResultActions patch(String path, String body) throws Exception {
        return send(HttpMethod.PATCH, path, body);
    }

    public ResultActions delete(String path) throws Exception {
        return send(HttpMethod.DELETE, path, null);
    }

    public Cookie cookie(String name) {
        return cookies.get(name);
    }

    public ApiClient withCookie(Cookie cookie) {
        cookies.put(cookie.getName(), cookie);
        return this;
    }

    public ApiClient withoutCookie(String name) {
        cookies.remove(name);
        return this;
    }

    private ResultActions send(HttpMethod method, String path, String body) throws Exception {
        boolean write = method != HttpMethod.GET;
        if (write && !cookies.containsKey("XSRF-TOKEN")) {
            get("/auth/csrf");
        }
        MockHttpServletRequestBuilder request = MockMvcRequestBuilders.request(method,
                java.net.URI.create("/api/v1" + path));
        if (!cookies.isEmpty()) {
            request.cookie(cookies.values().toArray(Cookie[]::new));
        }
        if (write) {
            request.header("X-XSRF-TOKEN", cookies.get("XSRF-TOKEN").getValue());
        }
        if (body != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        ResultActions result = mvc.perform(request);
        ApiContract.validate(method, path, result.andReturn().getResponse());
        store(result.andReturn().getResponse());
        return result;
    }

    private void store(MockHttpServletResponse response) {
        for (Cookie cookie : response.getCookies()) {
            if (cookie.getMaxAge() == 0) {
                cookies.remove(cookie.getName());
            } else {
                cookies.put(cookie.getName(), cookie);
            }
        }
    }
}
