import type { UserProfile } from "./api/types";

export function initialsOf({ firstName, lastName }: UserProfile): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}
