/**
 * Cookie that says whether this browser last had something to resume. The server only uses it to keep the place of "Continue
 * watching", which arrives after the page: it holds no data about the user.
 */
export const PROGRESS_HINT = "ciolaflix_resumes";

const YEAR_SECONDS = 60 * 60 * 24 * 365;

export function rememberProgress(hasProgress: boolean) {
  document.cookie = `${PROGRESS_HINT}=1; Path=/; SameSite=Lax; Max-Age=${hasProgress ? YEAR_SECONDS : 0}`;
}
