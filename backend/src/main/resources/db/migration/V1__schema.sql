create table users (
    id               bigint       not null auto_increment primary key,
    -- Exact comparison: the application already stores emails in lowercase.
    email            varchar(254) character set utf8mb4 collate utf8mb4_bin not null,
    password_hash    varchar(255) not null,
    first_name       varchar(80)  not null,
    last_name        varchar(80)  not null,
    preferred_locale varchar(2)   not null,
    created_at       datetime(6)  not null,
    updated_at       datetime(6)  not null,
    constraint uk_users_email unique (email)
) character set utf8mb4 collate utf8mb4_unicode_ci;

create table refresh_tokens (
    id         bigint      not null auto_increment primary key,
    user_id    bigint      not null,
    family_id  varchar(36) not null,
    token_hash varchar(64) not null,
    remember   boolean     not null,
    expires_at datetime(6) not null,
    used_at    datetime(6) null,
    revoked_at datetime(6) null,
    constraint uk_refresh_tokens_hash unique (token_hash),
    constraint fk_refresh_tokens_user foreign key (user_id) references users (id) on delete cascade,
    index ix_refresh_tokens_family (family_id),
    index ix_refresh_tokens_expires (expires_at)
) character set utf8mb4 collate utf8mb4_unicode_ci;

-- TMDB numbers movies and TV shows separately: the id alone does not identify a title.
create table media (
    id         bigint     not null auto_increment primary key,
    media_type varchar(5) not null,
    tmdb_id    bigint     not null,
    constraint uk_media_type_tmdb unique (media_type, tmdb_id)
) character set utf8mb4 collate utf8mb4_unicode_ci;

create table library_entries (
    user_id    bigint      not null,
    list_type  varchar(9)  not null,
    media_id   bigint      not null,
    created_at datetime(6) not null,
    primary key (user_id, list_type, media_id),
    constraint fk_library_entries_user foreign key (user_id) references users (id) on delete cascade,
    constraint fk_library_entries_media foreign key (media_id) references media (id),
    index ix_library_entries_recent (user_id, list_type, created_at desc)
) character set utf8mb4 collate utf8mb4_unicode_ci;

create table watch_progress (
    user_id          bigint      not null,
    media_id         bigint      not null,
    position_seconds int         not null,
    duration_seconds int         not null,
    season_number    int         null,
    episode_number   int         null,
    updated_at       datetime(6) not null,
    primary key (user_id, media_id),
    constraint fk_watch_progress_user foreign key (user_id) references users (id) on delete cascade,
    constraint fk_watch_progress_media foreign key (media_id) references media (id),
    index ix_watch_progress_recent (user_id, updated_at desc)
) character set utf8mb4 collate utf8mb4_unicode_ci;
