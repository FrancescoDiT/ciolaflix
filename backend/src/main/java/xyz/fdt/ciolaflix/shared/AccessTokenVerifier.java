package xyz.fdt.ciolaflix.shared;

import java.util.Optional;

public interface AccessTokenVerifier {

    /** The user, if the token is valid. */
    Optional<CurrentUser> verify(String token);
}
