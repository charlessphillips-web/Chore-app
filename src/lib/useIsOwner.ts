import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { isAppOwner } from './db';

/** Is the signed-in account an app owner? null while checking (including while a reload restores the sign-in), false if signed out. */
export function useIsOwner(): boolean | null {
  const { ready, user } = useApp();
  const uid = user && !user.isAnonymous ? user.uid : null;
  const [result, setResult] = useState<{ uid: string; owner: boolean } | null>(null);
  useEffect(() => {
    if (!uid) return;
    let live = true;
    isAppOwner(uid).then((owner) => live && setResult({ uid, owner }));
    return () => { live = false; };
  }, [uid]);
  if (!ready) return null;
  if (!uid) return false;
  return result?.uid === uid ? result.owner : null;
}
