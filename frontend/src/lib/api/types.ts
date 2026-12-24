import type { components } from "./schema";

type Schemas = components["schemas"];

export type AppLocale = Schemas["Locale"];
export type MediaType = Schemas["MediaType"];
export type CollectionName = Schemas["CollectionName"];
export type ErrorCode = Schemas["ErrorCode"];
export type Problem = Schemas["Problem"];
export type FieldError = Schemas["FieldError"];
export type UserRole = Schemas["UserRole"];
export type UserProfile = Schemas["UserProfile"];
export type AdminUser = Schemas["AdminUser"];
export type UserPage = Schemas["UserPage"];
export type CreateUserRequest = Schemas["CreateUserRequest"];
export type UpdateUserRequest = Schemas["UpdateUserRequest"];
export type SetPasswordRequest = Schemas["SetPasswordRequest"];
export type LoginRequest = Schemas["LoginRequest"];
export type UpdateProfileRequest = Schemas["UpdateProfileRequest"];
export type ChangePasswordRequest = Schemas["ChangePasswordRequest"];
export type DeleteAccountRequest = Schemas["DeleteAccountRequest"];
export type MediaKey = Schemas["MediaKey"];
export type MediaSummary = Schemas["MediaSummary"];
export type MediaPage = Schemas["MediaPage"];
export type Genre = Schemas["Genre"];
export type CastMember = Schemas["CastMember"];
export type MovieDetail = Schemas["MovieDetail"];
export type TvShowDetail = Schemas["TvShowDetail"];
export type SeasonSummary = Schemas["SeasonSummary"];
export type SeasonDetail = Schemas["SeasonDetail"];
export type Episode = Schemas["Episode"];
/** What identifies an episode within its show. */
export type EpisodeRef = Pick<Episode, "seasonNumber" | "episodeNumber">;
export type LibraryStatus = Schemas["LibraryStatus"];
export type SaveProgressRequest = Schemas["SaveProgressRequest"];
export type Progress = Schemas["Progress"];
export type ProgressItem = Schemas["ProgressItem"];
export type ProgressPage = Schemas["ProgressPage"];
