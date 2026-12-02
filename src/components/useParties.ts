/** Party clean-ups that are still going, live. See lib/party. */
import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { watchParties, watchParty } from '../lib/db';
import type { Party } from '../lib/party';

export function useParties(): Party[] {
  const { house } = useApp();
  const [parties, setParties] = useState<Party[]>([]);
  const houseId = house?.id;
  useEffect(() => (houseId ? watchParties(houseId, setParties, () => {}) : undefined), [houseId]);
  return houseId ? parties : [];
}

/** One party (undefined while loading, null if it's gone). */
export function useParty(id: string | undefined): Party | null | undefined {
  const { house } = useApp();
  const [party, setParty] = useState<{ id: string; p: Party | null } | null>(null);
  const houseId = house?.id;
  useEffect(() => (houseId && id ? watchParty(houseId, id, (p) => setParty({ id, p }), () => setParty({ id, p: null })) : undefined), [houseId, id]);
  return party && party.id === id ? party.p : undefined;
}
