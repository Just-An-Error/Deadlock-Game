/**
 * Local record of completed climbs, one entry per UTC date.
 * Persisted only with consent. Powers streak / summit count / best day.
 */
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { StorageService } from './storage.service';
import { addUtcDays, diffUtcDays, todayUtc } from '../util/uptime';
import { SUMMIT_METERS } from '../models/api.models';
import { QUESTION_COUNT } from './progress.service';

/** One finished climb on one UTC date. */
export interface HistoryEntry {
  date: string; // yyyy-MM-dd UTC
  altitude: number;
  tiersReached: number[]; // tiers of accepted answers, in question order
  summit: boolean; // altitude >= 12000
}

@Injectable({ providedIn: 'root' })
export class HistoryService {
  private readonly storage = inject(StorageService);

  /** All entries, newest date first. */
  readonly entries = signal<HistoryEntry[]>(this.restore());

  readonly streak = computed(() => this.computeStreak(this.entries()));
  readonly summitCount = computed(
    () => this.entries().filter((e) => e.summit).length,
  );
  readonly best = computed<HistoryEntry | null>(() => {
    let best: HistoryEntry | null = null;
    for (const e of this.entries()) {
      if (!best || e.altitude > best.altitude) best = e;
    }
    return best;
  });

  constructor() {
    effect(() => {
      this.storage.write('history', this.entries());
    });
  }

  /**
   * Record a finished climb. Re-completing the same date replaces the entry
   * (keep the better run, matching "any score counts" streak semantics).
   */
  recordRun(date: string, altitude: number, tiersReached: number[]): void {
    if (tiersReached.length < QUESTION_COUNT) return; // must be a full run
    const entry: HistoryEntry = {
      date,
      altitude,
      tiersReached: [...tiersReached],
      summit: altitude >= SUMMIT_METERS,
    };
    const rest = this.entries().filter((e) => e.date !== date);
    const previous = this.entries().find((e) => e.date === date);
    if (previous && previous.altitude >= altitude) {
      return; // already have an equal-or-better run recorded
    }
    this.entries.set([...rest, entry].sort((a, b) => (a.date < b.date ? 1 : -1)));
  }

  hasEntry(date: string): boolean {
    return this.entries().some((e) => e.date === date);
  }

  /**
   * Consecutive UTC days ending today or yesterday.
   * Returns 0 when there is no entry for today or yesterday.
   */
  private computeStreak(entries: HistoryEntry[]): number {
    if (entries.length === 0) return 0;
    const today = todayUtc();
    const dates = new Set(entries.map((e) => e.date));
    const anchor =
      dates.has(today) ? today : dates.has(addUtcDays(today, -1)) ? addUtcDays(today, -1) : null;
    if (!anchor) return 0;
    let streak = 0;
    let cursor = anchor;
    while (dates.has(cursor)) {
      streak++;
      cursor = addUtcDays(cursor, -1);
    }
    return streak;
  }

  private restore(): HistoryEntry[] {
    const stored = this.storage.read<HistoryEntry[]>('history');
    if (!Array.isArray(stored)) return [];
    const today = todayUtc();
    return stored
      .filter(
        (e) =>
          e &&
          typeof e.date === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(e.date) &&
          typeof e.altitude === 'number' &&
          diffUtcDays(today, e.date) >= 0, // drop future dates (clock changes)
      )
      .map((e) => ({
        date: e.date,
        altitude: e.altitude,
        tiersReached: Array.isArray(e.tiersReached) ? e.tiersReached.filter((t) => typeof t === 'number') : [],
        summit: !!e.summit,
      }))
      .sort((a, b) => (a.date < b.date ? 1 : -1));
  }
}
