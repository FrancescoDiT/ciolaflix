package xyz.fdt.ciolaflix.shared;

import java.util.Optional;

public interface AccessTokenVerifier {

    /** L'utente, se il token è valido. */
    Optional<CurrentUser> verify(String token);
}
