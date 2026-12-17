/**
 * Today's climb state: 7 questions, 30 s each. Signals-only store.
 * Persists to localStorage after every change — only when consent was granted.
 * Stale dates (progress from another UTC day) are ignored and reset.
 */
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { StorageService } from './storage.service';
import { todayUtc } from '../util/uptime';
import { GuessResponse } from '../models/api.models';

export const QUESTION_SECONDS = 30;
export const QUESTION_COUNT = 7;

/** One answered (or skipped/timed-out) question. */
export interface QuestionResult {
  index: number;
  entityId?: string;
  entityName?: string;
  tier?: number;
  meters: number; // 0 when wrong / skipped / timeout
  correct: boolean;
  guessedName: string; // what the player typed ('' when skipped)
  timedOut?: boolean;
}

export interface ProgressState {
  date: string;
  currentQuestionIndex: number; // 0..6
  results: QuestionResult[]; // answers so far, in order
  completed: boolean;
}

const initialState = (date: string): ProgressState => ({
  date,
  currentQuestionIndex: 0,
  results: [],
  completed: false,
});

@Injectable({ providedIn: 'root' })
export class ProgressService {
  private readonly storage = inject(StorageService);

  /** The UTC date this state belongs to (re-evaluated by resetForNewDate). */
  readonly today = signal<string>(todayUtc());

  /** Restored progress for today, or a fresh state. */
  readonly state = signal<ProgressState>(this.restore());

  readonly currentQuestionIndex = computed(() => this.state().currentQuestionIndex);
  readonly results = computed(() => this.state().results);
  readonly completed = computed(() => this.state().completed);

  /** Sum of gained meters. */
  readonly altitude = computed(() =>
    this.state().results.reduce((sum, r) => sum + r.meters, 0),
  );

  /** Seconds left on the current question (null = timer not running). */
  readonly secondsLeft = signal<number | null>(null);

  private ticker: ReturnType<typeof setInterval> | null = null;
  private startedAt = 0;

  constructor() {
    // Persist after every change — writes are no-ops without consent.
    effect(() => {
      const snapshot = this.state();
      this.storage.write('progress', snapshot);
    });
  }

  /** Whether today's run was already finished (used to resume to results). */
  isTodayCompleted(): boolean {
    return this.state().date === this.today() && this.state().completed;
  }

  /**
   * Record a validated guess outcome for the current question and advance.
   * `index` is guarded so a stale response can never corrupt state.
   */
  lockIn(result: {
    index: number;
    correct: boolean;
    entity?: GuessResponse['entity'];
    meters?: number;
    guessedName: string;
  }): void {
    if (this.state().completed) return;
    if (result.index !== this.state().currentQuestionIndex) return;
    this.stopTimer();
    const entry: QuestionResult = {
      index: result.index,
      correct: result.correct,
      meters: result.correct ? Math.max(0, Math.trunc(result.meters ?? 0)) : 0,
      entityId: result.correct ? result.entity?.id : undefined,
      entityName: result.correct ? result.entity?.name : undefined,
      tier: result.correct ? result.entity?.tier : undefined,
      guessedName: result.guessedName,
    };
    this.advance(entry);
  }

  /** Player skipped the question (button or 30 s timeout) → 0 m, move on. */
  skip(timedOut = false): void {
    if (this.state().completed) return;
    this.stopTimer();
    const index = this.state().currentQuestionIndex;
    this.advance({
      index,
      correct: false,
      meters: 0,
      guessedName: '',
      timedOut,
    });
  }

  /** Called by the play page when a new UTC day starts (or storage held another day). */
  resetForNewDate(date = todayUtc()): void {
    this.today.set(date);
    this.stopTimer();
    this.state.set(initialState(date));
    this.secondsLeft.set(null);
  }

  /** Drop stored progress entirely (fresh state for today). */
  clearToday(): void {
    this.resetForNewDate(this.today());
  }

  /* ---- timer ---- */

  /** Start the 30 s countdown for the current question. */
  startTimer(): void {
    this.stopTimer();
    this.secondsLeft.set(QUESTION_SECONDS);
    this.startedAt = Date.now();
    this.ticker = setInterval(() => this.tick(), 250);
  }

  /** Stop the countdown without touching question state. */
  stopTimer(): void {
    if (this.ticker !== null) {
      clearInterval(this.ticker);
      this.ticker = null;
    }
  }

  private tick(): void {
    const elapsed = (Date.now() - this.startedAt) / 1000;
    const left = Math.max(0, Math.ceil(QUESTION_SECONDS - elapsed));
    this.secondsLeft.set(left);
    if (left <= 0) {
      this.stopTimer();
      // Timeout counts as a skip (0 m). The play page observes this signal
      // transition and shows the timeout feedback.
      this.skip(true);
    }
  }

  /* ---- internals ---- */

  private advance(entry: QuestionResult): void {
    const s = this.state();
    const results = [...s.results, entry];
    const done = results.length >= QUESTION_COUNT;
    this.state.set({
      ...s,
      currentQuestionIndex: done ? s.currentQuestionIndex : s.currentQuestionIndex + 1,
      results,
      completed: done,
    });
    this.secondsLeft.set(null);
  }

  /** Load today's progress from storage; stale/invalid shapes are discarded. */
  private restore(): ProgressState {
    const date = todayUtc();
    const stored = this.storage.read<ProgressState>('progress');
    if (
      stored &&
      stored.date === date &&
      Array.isArray(stored.results) &&
      typeof stored.currentQuestionIndex === 'number' &&
      stored.currentQuestionIndex >= 0 &&
      stored.currentQuestionIndex <= QUESTION_COUNT &&
      !stored.completed
    ) {
      // Resume mid-run only if it is really today's run.
      return { ...initialState(date), ...stored, date };
    }
    if (stored && stored.date === date && stored.completed) {
      // Completed earlier today — keep so the play page can show results.
      return { ...initialState(date), ...stored, date };
    }
    return initialState(date);
  }
}
