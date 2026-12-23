package xyz.fdt.ciolaflix.profile;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import xyz.fdt.ciolaflix.support.ApiClient;
import xyz.fdt.ciolaflix.support.IntegrationTest;

class ProfileTest extends IntegrationTest {

    @Test
    void patchChangesOnlyTheFieldsSent() throws Exception {
        ApiClient client = new ApiClient(mvc).signedUp("profile@example.com");
        client.patch("/me", "{\"preferredLocale\":\"en\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.preferredLocale").value("en"))
                .andExpect(jsonPath("$.firstName").value("Ada"));
        client.patch("/me", "{\"firstName\":\" Grace \"}").andExpect(status().isOk());
        client.get("/me").andExpect(jsonPath("$.firstName").value("Grace"))
                .andExpect(jsonPath("$.lastName").value("Rossi"))
                .andExpect(jsonPath("$.preferredLocale").value("en"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"{}", "{\"firstName\":\"  \"}", "{\"firstName\":\"\"}", "{\"preferredLocale\":\"fr\"}"})
    void invalidPatchIsRejected(String body) throws Exception {
        new ApiClient(mvc).signedUp("profile@example.com").patch("/me", body).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
    }

    @Test
    void deletedAccountIsNoLongerAuthenticated() throws Exception {
        ApiClient client = new ApiClient(mvc).signedUp("profile@example.com");
        jdbc.update("delete from users");
        client.get("/me").andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
    }
}
