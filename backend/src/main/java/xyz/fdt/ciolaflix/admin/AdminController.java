package xyz.fdt.ciolaflix.admin;

import java.util.Locale;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;
import xyz.fdt.ciolaflix.api.AdminApi;
import xyz.fdt.ciolaflix.api.model.AdminUser;
import xyz.fdt.ciolaflix.api.model.CreateUserRequest;
import xyz.fdt.ciolaflix.api.model.SetPasswordRequest;
import xyz.fdt.ciolaflix.api.model.UpdateUserRequest;
import xyz.fdt.ciolaflix.api.model.UserPage;
import xyz.fdt.ciolaflix.auth.UserAdministration;
import xyz.fdt.ciolaflix.auth.UserMapper;
import xyz.fdt.ciolaflix.auth.UserRepository;
import xyz.fdt.ciolaflix.shared.CurrentUser;

/** SecurityConfig restricts the whole /admin path to administrators; UserAdministration says on whom each may act. */
@RestController
class AdminController implements AdminApi {

    private static final int PAGE_SIZE = 20;

    private final UserRepository users;
    private final UserAdministration administration;

    AdminController(UserRepository users, UserAdministration administration) {
        this.users = users;
        this.administration = administration;
    }

    @Override
    public ResponseEntity<UserPage> getUsers(String q, Integer page) {
        String text = q == null ? "" : q.strip().toLowerCase(Locale.ROOT);
        Page<UserRepository.Summary> found = users.search(text, PageRequest.of(page - 1, PAGE_SIZE));
        return ResponseEntity.ok(new UserPage(found.map(UserMapper::toAdminUser).getContent(), page,
                found.getTotalPages(), Math.toIntExact(found.getTotalElements())));
    }

    @Override
    public ResponseEntity<AdminUser> createUser(String csrf, CreateUserRequest body) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(UserMapper.toAdminUser(administration.create(CurrentUser.require(), body)));
    }

    @Override
    public ResponseEntity<AdminUser> updateUser(UUID userId, String csrf, UpdateUserRequest body) {
        return ResponseEntity.ok(UserMapper.toAdminUser(administration.rename(CurrentUser.require(), userId, body)));
    }

    @Override
    public ResponseEntity<Void> setUserPassword(UUID userId, String csrf, SetPasswordRequest body) {
        administration.setPassword(CurrentUser.require(), userId, body.getPassword());
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<Void> deleteUser(UUID userId, String csrf) {
        administration.delete(CurrentUser.require(), userId);
        return ResponseEntity.noContent().build();
    }
}
