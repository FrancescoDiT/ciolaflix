package xyz.fdt.ciolaflix.shared;

import java.util.Arrays;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.format.FormatterRegistry;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.method.HandlerTypePredicate;
import org.springframework.web.servlet.config.annotation.PathMatchConfigurer;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import xyz.fdt.ciolaflix.api.model.CollectionName;
import xyz.fdt.ciolaflix.api.model.Locale;
import xyz.fdt.ciolaflix.api.model.MediaType;

@Configuration
class WebConfig implements WebMvcConfigurer {

    static final String API_PREFIX = "/api/v1";
    private static final String API_PACKAGE = "xyz.fdt.ciolaflix.api";

    /** Prefix only for controllers that implement an interface generated from the contract. */
    @Override
    public void configurePathMatch(PathMatchConfigurer configurer) {
        configurer.addPathPrefix(API_PREFIX, HandlerTypePredicate.forAnnotation(RestController.class)
                .and(type -> Arrays.stream(type.getInterfaces())
                        .anyMatch(api -> api.getPackageName().equals(API_PACKAGE))));
    }

    /** The generator does not register the converters: without them, Spring would look for the constant "movie". */
    @Override
    public void addFormatters(FormatterRegistry registry) {
        registry.addConverter(String.class, MediaType.class, (Converter<String, MediaType>) MediaType::fromValue);
        registry.addConverter(String.class, CollectionName.class,
                (Converter<String, CollectionName>) CollectionName::fromValue);
        registry.addConverter(String.class, Locale.class, (Converter<String, Locale>) Locale::fromValue);
    }
}
