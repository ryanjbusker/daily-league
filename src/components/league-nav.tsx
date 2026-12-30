import Link from "next/link";

export function LeagueNav({
  leagueId,
  canManage,
}: {
  leagueId: string;
  canManage: boolean;
}) {
  const links = [
    { href: `/leagues/${leagueId}`, label: "Leaderboard" },
    { href: `/leagues/${leagueId}/submit`, label: "Submit" },
    { href: `/leagues/${leagueId}/mine`, label: "My scores" },
    { href: `/leagues/${leagueId}/members`, label: "Members" },
  ];
  if (canManage) links.push({ href: `/leagues/${leagueId}/manage`, label: "Manage" });

  return (
    <nav className="flex flex-wrap gap-2">
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          className="rounded-lg border border-border px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
