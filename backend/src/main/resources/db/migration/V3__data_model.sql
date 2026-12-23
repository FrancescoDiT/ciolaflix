-- Sessions as rows, one position per episode, public ids that say nothing about the number of users.
-- The new tables are built beside the live ones and swapped in by the last statement: if anything fails before it, the
-- live tables are untouched. The old ones stay as old_* until a later migration drops them.
-- What an attempt that failed halfway may have left.
drop table if exists new_continue_watching, new_watch_progress, new_library_entries, new_titles, new_refresh_tokens,
    new_sessions, new_users;

create table new_users (
    id               uuid         not null primary key,
    email            varchar(254) character set utf8mb4 collate utf8mb4_bin not null,
    password_hash    varchar(255) not null,
    first_name       varchar(80)  not null,
    last_name        varchar(80)  not null,
    preferred_locale enum ('EN', 'IT')      not null,
    role             enum ('ADMIN', 'USER') not null,
    created_at       datetime(6)  not null,
    updated_at       datetime(6)  not null,
    constraint uk_users_email unique (email),
    constraint ck_users_email check (email not regexp '[A-Z]'),
    constraint ck_users_names check (char_length(trim(first_name)) > 0 and char_length(trim(last_name)) > 0),
    index ix_users_recent (created_at desc, id desc)
) character set utf8mb4 collate utf8mb4_unicode_ci;

create table new_sessions (
    id         uuid        not null primary key,
    user_id    uuid        not null,
    remember   boolean     not null,
    created_at datetime(6) not null,
    expires_at datetime(6) not null,
    constraint ck_sessions_expiry check (expires_at > created_at),
    constraint fk_sessions_owner foreign key (user_id) references new_users (id) on delete cascade,
    index ix_sessions_user (user_id),
    index ix_sessions_expires (expires_at)
) character set utf8mb4 collate utf8mb4_unicode_ci;

create table new_refresh_tokens (
    id         bigint      not null auto_increment primary key,
    session_id uuid        not null,
    token_hash varchar(64) character set ascii collate ascii_bin not null,
    expires_at datetime(6) not null,
    used_at    datetime(6) null,
    constraint uk_refresh_tokens_hash unique (token_hash),
    constraint fk_refresh_tokens_session foreign key (session_id) references new_sessions (id) on delete cascade,
    index ix_refresh_tokens_session (session_id),
    index ix_refresh_tokens_expires (expires_at)
) character set utf8mb4 collate utf8mb4_unicode_ci;

create table new_titles (
    media_type enum ('MOVIE', 'TV') not null,
    tmdb_id    bigint               not null,
    primary key (media_type, tmdb_id),
    constraint ck_titles_tmdb_id check (tmdb_id > 0)
) character set utf8mb4 collate utf8mb4_unicode_ci;

create table new_library_entries (
    user_id    uuid                           not null,
    list_type  enum ('FAVORITE', 'WATCHLIST') not null,
    media_type enum ('MOVIE', 'TV')           not null,
    tmdb_id    bigint                         not null,
    added_at   datetime(6)                    not null,
    primary key (user_id, list_type, media_type, tmdb_id),
    constraint fk_library_entries_owner foreign key (user_id) references new_users (id) on delete cascade,
    constraint fk_library_entries_title foreign key (media_type, tmdb_id) references new_titles (media_type, tmdb_id),
    index ix_library_entries_title (media_type, tmdb_id),
    index ix_library_entries_recent (user_id, list_type, added_at desc)
) character set utf8mb4 collate utf8mb4_unicode_ci;

create table new_watch_progress (
    user_id          uuid                 not null,
    media_type       enum ('MOVIE', 'TV') not null,
    tmdb_id          bigint               not null,
    season_number    int                  not null,
    episode_number   int                  not null,
    position_seconds int                  not null,
    duration_seconds int                  not null,
    updated_at       datetime(6)          not null,
    primary key (user_id, media_type, tmdb_id, season_number, episode_number),
    constraint ck_watch_progress_episode check (
        (media_type = 'MOVIE' and season_number = 0 and episode_number = 0)
        or (media_type = 'TV' and season_number >= 0 and episode_number >= 1)),
    constraint ck_watch_progress_position check (
        duration_seconds between 1 and 86400 and position_seconds between 0 and duration_seconds),
    constraint fk_watch_progress_owner foreign key (user_id) references new_users (id) on delete cascade,
    constraint fk_watch_progress_title foreign key (media_type, tmdb_id) references new_titles (media_type, tmdb_id),
    index ix_watch_progress_title (media_type, tmdb_id)
) character set utf8mb4 collate utf8mb4_unicode_ci;

create table new_continue_watching (
    user_id        uuid                 not null,
    media_type     enum ('MOVIE', 'TV') not null,
    tmdb_id        bigint               not null,
    season_number  int                  not null,
    episode_number int                  not null,
    primary key (user_id, media_type, tmdb_id),
    constraint fk_continue_watching_progress
        foreign key (user_id, media_type, tmdb_id, season_number, episode_number)
        references new_watch_progress (user_id, media_type, tmdb_id, season_number, episode_number) on delete cascade
) character set utf8mb4 collate utf8mb4_unicode_ci;

insert into new_users
select uuid_v7(), email, password_hash, first_name, last_name, preferred_locale, role, created_at, updated_at
from users order by id;

insert into new_titles select media_type, tmdb_id from media;

insert into new_library_entries
select n.id, e.list_type, m.media_type, m.tmdb_id, e.created_at
from library_entries e join users o on o.id = e.user_id join new_users n on n.email = o.email
    join media m on m.id = e.media_id;

-- Rows no real player can have produced stay behind in the old table.
insert into new_watch_progress
select n.id, m.media_type, m.tmdb_id, if(m.media_type = 'MOVIE', 0, p.season_number),
    if(m.media_type = 'MOVIE', 0, p.episode_number), least(p.position_seconds, p.duration_seconds),
    p.duration_seconds, p.updated_at
from watch_progress p join users o on o.id = p.user_id join new_users n on n.email = o.email
    join media m on m.id = p.media_id
where p.duration_seconds between 1 and 86400 and p.position_seconds >= 0
    and (m.media_type = 'MOVIE' or (p.season_number >= 0 and p.episode_number >= 1));

insert into new_continue_watching
select user_id, media_type, tmdb_id, season_number, episode_number
from new_watch_progress where media_type = 'TV' or position_seconds < duration_seconds * 0.95;

rename table users to old_users, refresh_tokens to old_refresh_tokens, media to old_media,
    library_entries to old_library_entries, watch_progress to old_watch_progress,
    new_users to users,
    new_sessions to sessions,
    new_refresh_tokens to refresh_tokens,
    new_titles to titles,
    new_library_entries to library_entries,
    new_watch_progress to watch_progress,
    new_continue_watching to continue_watching;
