/** The house's supplies (toilet roll for each bathroom, bin bags...), live. See lib/supplies. */
import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { watchSupplies } from '../lib/db';
import { allSupplies, type Supply } from '../lib/supplies';

export function useSupplies(): Supply[] {
  const { house } = useApp();
  const [saved, setSaved] = useState<Supply[]>([]);
  const houseId = house?.id;
  useEffect(() => (houseId ? watchSupplies(houseId, setSaved, () => {}) : undefined), [houseId]);
  return house ? allSupplies(saved, house.chores) : [];
}
