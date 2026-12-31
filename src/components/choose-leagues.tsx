"use client";

export type ChooseLeagueOption = {
  id: string;
  name: string;
};

export function ChooseLeagues({
  leagues,
  selectedIds,
  onChange,
  idPrefix = "league",
}: {
  leagues: ChooseLeagueOption[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  idPrefix?: string;
}) {
  if (leagues.length <= 1) return null;

  const allSelected =
    leagues.length > 0 && leagues.every((league) => selectedIds.includes(league.id));

  return (
    <fieldset className="flex flex-col gap-2 rounded-xl border border-border/80 p-3">
      <legend className="px-1 text-sm font-medium">Choose leagues</legend>
      <p className="text-xs text-muted-foreground">
        Submits to every selected league where the game is enabled. All are
        checked by default.
      </p>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={allSelected}
          onChange={(event) => {
            onChange(
              event.target.checked ? leagues.map((league) => league.id) : [],
            );
          }}
        />
        All leagues
      </label>
      <div className="flex flex-col gap-1.5">
        {leagues.map((league) => {
          const checked = selectedIds.includes(league.id);
          return (
            <label
              key={league.id}
              className="flex items-center gap-2 text-sm"
              htmlFor={`${idPrefix}-${league.id}`}
            >
              <input
                id={`${idPrefix}-${league.id}`}
                type="checkbox"
                checked={checked}
                onChange={(event) => {
                  if (event.target.checked) {
                    onChange([...selectedIds, league.id]);
                  } else {
                    onChange(selectedIds.filter((id) => id !== league.id));
                  }
                }}
              />
              {league.name}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
