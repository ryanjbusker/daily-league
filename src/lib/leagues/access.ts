export type MembershipStatus = "active" | "invited" | "left";

export interface LeagueMembership {
  userId: string;
  leagueId: string;
  status: MembershipStatus;
}

/**
 * A viewer may see a league only with an active membership in that league.
 * Server data access must apply this check. UI hiding is not authorization.
 */
export function canViewLeague(
  membership: LeagueMembership | null | undefined,
  viewerId: string,
  leagueId: string,
): boolean {
  if (!membership) return false;
  return (
    membership.userId === viewerId &&
    membership.leagueId === leagueId &&
    membership.status === "active"
  );
}
