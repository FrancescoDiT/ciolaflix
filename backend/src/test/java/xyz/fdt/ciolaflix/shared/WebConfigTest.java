package xyz.fdt.ciolaflix.shared;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import xyz.fdt.ciolaflix.api.model.CollectionName;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.MediaType;

@WebMvcTest(WebConfigTest.ProbeController.class)
@AutoConfigureMockMvc(addFilters = false)
@Import({WebConfig.class, WebConfigTest.ProbeController.class})
class WebConfigTest {

    @Autowired
    MockMvc mvc;

    @Test
    void convertsContractValues() throws Exception {
        mvc.perform(get("/probe/movie?collection=top-rated&locale=en"))
                .andExpect(status().isOk())
                .andExpect(content().string("MOVIE TOP_RATED EN"));
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "/probe/person?collection=popular&locale=it",
        "/probe/tv?collection=worst&locale=it",
        "/probe/tv?collection=popular&locale=fr"
    })
    void rejectsUnknownValues(String path) throws Exception {
        mvc.perform(get(path)).andExpect(status().isBadRequest());
    }

    @Test
    void doesNotPrefixControllersOutsideTheContract() throws Exception {
        mvc.perform(get("/api/v1/probe/movie?collection=popular&locale=it")).andExpect(status().isNotFound());
    }

    @RestController
    static class ProbeController {

        @GetMapping("/probe/{mediaType}")
        String probe(@PathVariable("mediaType") MediaType mediaType,
                @RequestParam("collection") CollectionName collection, @RequestParam("locale") Locale locale) {
            return mediaType.name() + " " + collection.name() + " " + locale.name();
        }
    }
}
