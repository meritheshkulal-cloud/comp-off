import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError } from '@/src/lib/firebase';
import { computeLedger } from '@/src/lib/ledger';
import {
  sanitizeNote,
  sanitizeTime,
  validateLeaveInput,
  validateOvertimeInput,
  validatePreferences,
} from '@/src/lib/validation';
import {
  type LeaveEntry,
  type LeaveInput,
  OperationType,
  type OvertimeEntry,
  type OvertimeInput,
  type UserPreferences,
} from '@/src/types/timebank';

const DEFAULT_PREFERENCES: UserPreferences = {
  workdayMinutes: 480,
  matchOrder: 'fifo',
};

function timestampToMs(value: unknown): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (value && typeof value === 'object' && 'toMillis' in value && typeof (value as { toMillis: () => number }).toMillis === 'function') {
    return (value as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

export function useTimeBankData() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [overtimeEntries, setOvertimeEntries] = useState<OvertimeEntry[]>([]);
  const [leaveEntries, setLeaveEntries] = useState<LeaveEntry[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [hasSavedPrefs, setHasSavedPrefs] = useState(false);
  const [loadingOvertime, setLoadingOvertime] = useState(false);
  const [loadingLeave, setLoadingLeave] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setOvertimeEntries([]);
        setLeaveEntries([]);
        setPreferences(DEFAULT_PREFERENCES);
        setHasSavedPrefs(false);
        setLoadingOvertime(false);
        setLoadingLeave(false);
        setDataError(null);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) return;

    setLoadingOvertime(true);
    setLoadingLeave(true);
    setDataError(null);

    const otPath = `users/${uid}/overtimeEntries`;
    const otQuery = query(
      collection(db, otPath),
      where('ownerId', '==', uid),
      limit(500),
    );
    const unsubOt = onSnapshot(
      otQuery,
      (snapshot) => {
        const list: OvertimeEntry[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            date: String(data.date ?? ''),
            durationMinutes: Number(data.durationMinutes ?? 0),
            startTime: String(data.startTime ?? ''),
            endTime: String(data.endTime ?? ''),
            note: String(data.note ?? ''),
            createdAtMs: timestampToMs(data.createdAt),
            updatedAtMs: timestampToMs(data.updatedAt),
          };
        });
        setOvertimeEntries(list);
        setLoadingOvertime(false);
      },
      (error) => {
        setLoadingOvertime(false);
        setDataError(error.message);
        handleFirestoreError(error, OperationType.LIST, otPath);
      },
    );

    const lvPath = `users/${uid}/leaveEntries`;
    const lvQuery = query(
      collection(db, lvPath),
      where('ownerId', '==', uid),
      limit(500),
    );
    const unsubLv = onSnapshot(
      lvQuery,
      (snapshot) => {
        const list: LeaveEntry[] = snapshot.docs.map((d) => {
          const data = d.data();
          const rawManual = Array.isArray(data.manualAllocations) ? data.manualAllocations : [];
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? uid),
            date: String(data.date ?? ''),
            durationMinutes: Number(data.durationMinutes ?? 0),
            note: String(data.note ?? ''),
            allocationMode: data.allocationMode === 'manual' ? 'manual' : 'auto',
            manualAllocations: rawManual
              .filter(
                (item): item is { overtimeId: string; minutes: number } =>
                  item &&
                  typeof item === 'object' &&
                  typeof item.overtimeId === 'string' &&
                  typeof item.minutes === 'number',
              )
              .map((item) => ({
                overtimeId: item.overtimeId,
                minutes: Math.round(item.minutes),
              })),
            createdAtMs: timestampToMs(data.createdAt),
            updatedAtMs: timestampToMs(data.updatedAt),
          };
        });
        setLeaveEntries(list);
        setLoadingLeave(false);
      },
      (error) => {
        setLoadingLeave(false);
        setDataError(error.message);
        handleFirestoreError(error, OperationType.LIST, lvPath);
      },
    );

    // One-time read for user preferences
    const prefsPath = `users/${uid}/settings/preferences`;
    getDoc(doc(db, 'users', uid, 'settings', 'preferences'))
      .then((snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setPreferences({
            workdayMinutes: Number(data.workdayMinutes ?? DEFAULT_PREFERENCES.workdayMinutes),
            matchOrder: data.matchOrder === 'lifo' ? 'lifo' : 'fifo',
          });
          setHasSavedPrefs(true);
        } else {
          setPreferences(DEFAULT_PREFERENCES);
          setHasSavedPrefs(false);
        }
      })
      .catch((error) => {
        // Non-fatal fallback only after logging structured error context
        console.error('Failed to load preferences:', prefsPath, error);
      });

    return () => {
      unsubOt();
      unsubLv();
    };
  }, [authReady, uid]);

  const ledger = useMemo(
    () => computeLedger(overtimeEntries, leaveEntries, preferences.matchOrder),
    [overtimeEntries, leaveEntries, preferences.matchOrder],
  );

  const addOvertime = useCallback(
    async (input: OvertimeInput): Promise<void> => {
      if (!uid) throw new Error('You must be signed in.');
      const payload: OvertimeInput = {
        date: input.date.trim(),
        durationMinutes: Math.round(input.durationMinutes),
        startTime: sanitizeTime(input.startTime),
        endTime: sanitizeTime(input.endTime),
        note: sanitizeNote(input.note),
      };
      const err = validateOvertimeInput(payload);
      if (err) throw new Error(err);

      const path = `users/${uid}/overtimeEntries`;
      try {
        await addDoc(collection(db, path), {
          ownerId: uid,
          date: payload.date,
          durationMinutes: payload.durationMinutes,
          startTime: payload.startTime,
          endTime: payload.endTime,
          note: payload.note,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid],
  );

  const updateOvertime = useCallback(
    async (entryId: string, input: OvertimeInput): Promise<void> => {
      if (!uid) throw new Error('You must be signed in.');
      const payload: OvertimeInput = {
        date: input.date.trim(),
        durationMinutes: Math.round(input.durationMinutes),
        startTime: sanitizeTime(input.startTime),
        endTime: sanitizeTime(input.endTime),
        note: sanitizeNote(input.note),
      };
      const err = validateOvertimeInput(payload);
      if (err) throw new Error(err);

      const path = `users/${uid}/overtimeEntries/${entryId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'overtimeEntries', entryId), {
          date: payload.date,
          durationMinutes: payload.durationMinutes,
          startTime: payload.startTime,
          endTime: payload.endTime,
          note: payload.note,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid],
  );

  const deleteOvertime = useCallback(
    async (entryId: string): Promise<void> => {
      if (!uid) throw new Error('You must be signed in.');
      const path = `users/${uid}/overtimeEntries/${entryId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'overtimeEntries', entryId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid],
  );

  const addLeave = useCallback(
    async (input: LeaveInput): Promise<void> => {
      if (!uid) throw new Error('You must be signed in.');
      const cleanManual =
        input.allocationMode === 'manual'
          ? input.manualAllocations
              .filter((m) => m.minutes > 0)
              .map((m) => ({
                overtimeId: m.overtimeId,
                minutes: Math.round(m.minutes),
              }))
              .slice(0, 20)
          : [];
      const payload: LeaveInput = {
        date: input.date.trim(),
        durationMinutes: Math.round(input.durationMinutes),
        note: sanitizeNote(input.note),
        allocationMode: input.allocationMode === 'manual' && cleanManual.length > 0 ? 'manual' : 'auto',
        manualAllocations: input.allocationMode === 'manual' && cleanManual.length > 0 ? cleanManual : [],
      };
      const err = validateLeaveInput(payload);
      if (err) throw new Error(err);

      const path = `users/${uid}/leaveEntries`;
      try {
        await addDoc(collection(db, path), {
          ownerId: uid,
          date: payload.date,
          durationMinutes: payload.durationMinutes,
          note: payload.note,
          allocationMode: payload.allocationMode,
          manualAllocations: payload.manualAllocations,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [uid],
  );

  const updateLeave = useCallback(
    async (entryId: string, input: LeaveInput): Promise<void> => {
      if (!uid) throw new Error('You must be signed in.');
      const cleanManual =
        input.allocationMode === 'manual'
          ? input.manualAllocations
              .filter((m) => m.minutes > 0)
              .map((m) => ({
                overtimeId: m.overtimeId,
                minutes: Math.round(m.minutes),
              }))
              .slice(0, 20)
          : [];
      const payload: LeaveInput = {
        date: input.date.trim(),
        durationMinutes: Math.round(input.durationMinutes),
        note: sanitizeNote(input.note),
        allocationMode: input.allocationMode === 'manual' && cleanManual.length > 0 ? 'manual' : 'auto',
        manualAllocations: input.allocationMode === 'manual' && cleanManual.length > 0 ? cleanManual : [],
      };
      const err = validateLeaveInput(payload);
      if (err) throw new Error(err);

      const path = `users/${uid}/leaveEntries/${entryId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'leaveEntries', entryId), {
          date: payload.date,
          durationMinutes: payload.durationMinutes,
          note: payload.note,
          allocationMode: payload.allocationMode,
          manualAllocations: payload.manualAllocations,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [uid],
  );

  const deleteLeave = useCallback(
    async (entryId: string): Promise<void> => {
      if (!uid) throw new Error('You must be signed in.');
      const path = `users/${uid}/leaveEntries/${entryId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'leaveEntries', entryId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid],
  );

  const savePreferences = useCallback(
    async (nextPrefs: UserPreferences): Promise<void> => {
      if (!uid) throw new Error('You must be signed in.');
      const clean: UserPreferences = {
        workdayMinutes: Math.round(nextPrefs.workdayMinutes),
        matchOrder: nextPrefs.matchOrder === 'lifo' ? 'lifo' : 'fifo',
      };
      const err = validatePreferences(clean);
      if (err) throw new Error(err);

      const path = `users/${uid}/settings/preferences`;
      const ref = doc(db, 'users', uid, 'settings', 'preferences');
      try {
        if (hasSavedPrefs) {
          await updateDoc(ref, {
            workdayMinutes: clean.workdayMinutes,
            matchOrder: clean.matchOrder,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ownerId: uid,
            workdayMinutes: clean.workdayMinutes,
            matchOrder: clean.matchOrder,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setHasSavedPrefs(true);
        }
        setPreferences(clean);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [uid, hasSavedPrefs],
  );

  const importBackup = useCallback(
    async (payload: {
      overtimeEntries: OvertimeInput[];
      leaveEntries: Array<{
        date: string;
        durationMinutes: number;
        note: string;
      }>;
    }): Promise<{ addedOvertime: number; addedLeave: number }> => {
      if (!uid) throw new Error('You must be signed in.');
      const batch = writeBatch(db);
      let addedOvertime = 0;
      let addedLeave = 0;

      for (const raw of payload.overtimeEntries.slice(0, 100)) {
        const clean: OvertimeInput = {
          date: raw.date.trim(),
          durationMinutes: Math.round(raw.durationMinutes),
          startTime: sanitizeTime(raw.startTime || ''),
          endTime: sanitizeTime(raw.endTime || ''),
          note: sanitizeNote(raw.note || ''),
        };
        if (validateOvertimeInput(clean)) continue;
        const ref = doc(collection(db, `users/${uid}/overtimeEntries`));
        batch.set(ref, {
          ownerId: uid,
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        addedOvertime += 1;
      }

      for (const raw of payload.leaveEntries.slice(0, 100)) {
        const clean: LeaveInput = {
          date: raw.date.trim(),
          durationMinutes: Math.round(raw.durationMinutes),
          note: sanitizeNote(raw.note || ''),
          allocationMode: 'auto',
          manualAllocations: [],
        };
        if (validateLeaveInput(clean)) continue;
        const ref = doc(collection(db, `users/${uid}/leaveEntries`));
        batch.set(ref, {
          ownerId: uid,
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        addedLeave += 1;
      }

      if (addedOvertime === 0 && addedLeave === 0) {
        throw new Error('No valid entries found in the selected file.');
      }

      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
      }

      return { addedOvertime, addedLeave };
    },
    [uid],
  );

  const loadSampleEntries = useCallback(async (): Promise<void> => {
    if (!uid) throw new Error('You must be signed in.');

    const daysAgo = (days: number) => {
      const d = new Date();
      d.setDate(d.getDate() - days);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    const sampleOvertime: OvertimeInput[] = [
      { date: daysAgo(24), durationMinutes: 30, startTime: '18:00', endTime: '18:30', note: 'Wrapped up client deck revisions' },
      { date: daysAgo(21), durationMinutes: 60, startTime: '18:00', endTime: '19:00', note: 'Monthly billing reconciliation' },
      { date: daysAgo(15), durationMinutes: 90, startTime: '17:30', endTime: '19:00', note: 'Production hotfix & verification' },
      { date: daysAgo(10), durationMinutes: 60, startTime: '18:00', endTime: '19:00', note: 'Sprint handoff documentation' },
      { date: daysAgo(4), durationMinutes: 30, startTime: '18:15', endTime: '18:45', note: 'Support escalation coverage' },
      { date: daysAgo(2), durationMinutes: 120, startTime: '18:00', endTime: '20:00', note: 'Quarter-end release testing' },
    ];

    const sampleLeave = [
      { date: daysAgo(12), durationMinutes: 120, note: 'Left early for dental appointment' },
      { date: daysAgo(6), durationMinutes: 60, note: 'Extended morning break' },
    ];

    await importBackup({ overtimeEntries: sampleOvertime, leaveEntries: sampleLeave });
  }, [uid, importBackup]);

  return {
    user,
    authReady,
    loading: loadingOvertime || loadingLeave,
    dataError,
    overtimeEntries,
    leaveEntries,
    preferences,
    ledger,
    addOvertime,
    updateOvertime,
    deleteOvertime,
    addLeave,
    updateLeave,
    deleteLeave,
    savePreferences,
    importBackup,
    loadSampleEntries,
  };
}
