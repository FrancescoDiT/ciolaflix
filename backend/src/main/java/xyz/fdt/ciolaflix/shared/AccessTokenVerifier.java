package xyz.fdt.ciolaflix.shared;

import java.util.Optional;

public interface AccessTokenVerifier {

    /** The user, if the token is valid and its session is still open. Reads the database. */
    Optional<CurrentUser> verify(String token);
}
