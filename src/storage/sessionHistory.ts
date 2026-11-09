import type { PuzzleDimensions } from '../puzzle/core/types';

export interface SessionRecord {
  readonly id: string;
  readonly timestamp: string;
  readonly dimensions: PuzzleDimensions;
  readonly scramble?: string;
  readonly solution?: string;
  readonly solutionLength?: number;
  readonly solveTimeMs?: number;
  readonly verified?: boolean;
}

const STORAGE_KEY = 'nexus.session-history.v1';
const MAX_RECORDS = 50;

function storageAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

export function loadSessionHistory(): SessionRecord[] {
  if (!storageAvailable()) return [];
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(value)) return [];
    return value.filter((record): record is SessionRecord => Boolean(
      record
      && typeof record === 'object'
      && 'id' in record
      && typeof record.id === 'string'
      && 'timestamp' in record
      && typeof record.timestamp === 'string',
    )).slice(0, MAX_RECORDS);
  } catch {
    return [];
  }
}

export function saveSessionHistory(records: readonly SessionRecord[]): void {
  if (!storageAvailable()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, MAX_RECORDS)));
  } catch {
    // Storage can be denied or full. Session functionality must continue without persistence.
  }
}

export function createSessionRecord(
  input: Omit<SessionRecord, 'id' | 'timestamp'>,
): SessionRecord {
  const randomId = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return {
    ...input,
    id: randomId,
    timestamp: new Date().toISOString(),
  };
}
