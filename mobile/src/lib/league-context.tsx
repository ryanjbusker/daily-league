import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { hasApiToken } from "./auth-token";
import { api } from "./client";
import {
  readSelectedLeagueId,
  saveSelectedLeagueId,
} from "./selected-league";
import { chooseShareLeagueId } from "./share-league";
import type { LeagueSummary, MeResponse } from "./types";

type LeagueContextValue = {
  connected: boolean;
  loading: boolean;
  me: MeResponse | null;
  league: LeagueSummary | null;
  error: string | null;
  refresh: () => Promise<void>;
  setLeagueId: (id: string) => void;
};

const LeagueContext = createContext<LeagueContextValue | null>(null);

export function LeagueProvider({ children }: { children: ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<MeResponse | null>(null);
  const [leagueId, setLeagueId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const ok = await hasApiToken();
      setConnected(ok);
      if (!ok) {
        setMe(null);
        return;
      }
      const savedLeagueId = leagueId ?? (await readSelectedLeagueId());
      const profile = await api.getMe(savedLeagueId);
      setMe(profile);
      const nextLeagueId = chooseShareLeagueId(profile.leagues, savedLeagueId);
      if (nextLeagueId && nextLeagueId !== leagueId) {
        setLeagueId(nextLeagueId);
      }
      if (nextLeagueId) {
        await saveSelectedLeagueId(nextLeagueId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [leagueId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const league =
    me?.leagues.find((l) => l.id === leagueId) ?? me?.leagues[0] ?? null;

  const value = useMemo(
    () => ({
      connected,
      loading,
      me,
      league,
      error,
      refresh,
      setLeagueId: (id: string) => {
        setLeagueId(id);
        void saveSelectedLeagueId(id);
      },
    }),
    [connected, loading, me, league, error, refresh],
  );

  return (
    <LeagueContext.Provider value={value}>{children}</LeagueContext.Provider>
  );
}

export function useLeague() {
  const ctx = useContext(LeagueContext);
  if (!ctx) throw new Error("useLeague requires LeagueProvider");
  return ctx;
}
