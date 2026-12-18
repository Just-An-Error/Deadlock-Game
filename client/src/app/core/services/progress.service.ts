/**
 * Today's climb state: 7 questions, a 30 s window each. Signals-only store.
 *
 * A question is a WINDOW, not a single attempt (REDESIGN §1):
 *   idle → guessing → (locked | expired)
 *   - the countdown starts when the question appears and never stops on a wrong guess;
 *   - `recordGuess` appends every attempt in order and NEVER advances;
 *   - a correct guess locks the answer (timer keeps running) until the player presses
 *     Next (`nextQuestion`) or the clock reaches 0 (`expire`);
 *   - `expire` finalizes the question — 0 m / timedOut when nothing was locked, or the
 *     locked score — and advances to the next question.
 *
 * Persists to localStorage after every change — only when consent was granted.
 * Stale dates (progress from another UTC day) are ignored and reset.
 */
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { StorageService } from './storage.service';
import { todayUtc } from '../util/uptime';
import { GuessResponse } from '../models/api.models';

export const QUESTION_SECONDS = 30;
export const QUESTION_COUNT = 7;

/** Per-question phase. `expired` is the transitional state inside `expire()`. */
export type QuestionPhase = 'idle' | 'guessing' | 'locked' | 'expired';

/** One finished (locked, timed-out or expired-after-lock) question. */
export interface QuestionResult {
  index: number;
  entityId?: string;
  entityName?: string;
  tier?: number;
  meters: number; // 0 when nothing was locked
  correct: boolean;
  guessedName: string; // accepted text when locked, last attempt on timeout, '' when none
  timedOut?: boolean;
  /** Every attempt typed for this question, in order (includes the accepted one). */
  guesses: string[];
  /** True when a correct answer was locked inside the window. */
  locked: boolean;
}

/** Outcome of one validated guess for the current question. */
export interface GuessOutcome {
  correct: boolean;
  entity?: GuessResponse['entity'];
  meters?: number;
  suggestion?: { name: string };
}

/** The accepted answer of the current question while it is locked. */
export interface LockedAnswer {
  entityId?: string;
  entityName?: string;
  tier?: number;
  meters: number;
  guessedName: string;
}

export interface ProgressState {
  date: string;
  currentQuestionIndex: number; // 0..6
  results: QuestionResult[]; // finalized answers so far, in order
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

  /** Sum of gained meters (only finalized results count). */
  readonly altitude = computed(() =>
    this.state().results.reduce((sum, r) => sum + r.meters, 0),
  );

  /** Phase of the question currently on screen. */
  readonly phase = signal<QuestionPhase>('idle');

  /** Seconds left on the current window (null = timer not running / no window). */
  readonly secondsLeft = signal<number | null>(null);

  /** Attempts typed so far for the question currently on screen, in order. */
  readonly currentGuesses = signal<readonly string[]>([]);

  /** The accepted answer once the current question is locked, else null. */
  readonly lockedAnswer = signal<LockedAnswer | null>(null);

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
   * Record one validated guess for the current question.
   *
   * Wrong guess → appended to `currentGuesses` and NOTHING else: the window keeps
   * running and the question never advances on its own from a guess.
   * Correct guess → the answer is locked (tier / entity / meters) and the phase moves
   * to `'locked'`; the countdown keeps running until `nextQuestion()` or `expire()`.
   *
   * `index` is guarded so a stale async response can never corrupt state.
   */
  recordGuess(index: number, text: string, outcome: GuessOutcome): void {
    if (this.state().completed) return;
    if (this.phase() !== 'guessing') return; // only an open, unlocked window accepts guesses
    if (index !== this.state().currentQuestionIndex) return;

    const attempt = text.trim();
    if (attempt === '') return;

    // Every attempt is kept, in order. A wrong guess only costs time: no advance.
    this.currentGuesses.update((list) => [...list, attempt]);
    if (!outcome.correct) return;

    const entity = outcome.entity;
    const meters = Math.max(0, Math.trunc(outcome.meters ?? 0));
    this.lockedAnswer.set({
      entityId: entity?.id,
      entityName: entity?.name,
      tier: entity?.tier,
      meters,
      guessedName: attempt,
    });
    this.phase.set('locked');
    // NOTE: the timer keeps running — the player may press Next early, or wait.
  }

  /**
   * Called at 0 s by the countdown (or by the page when the window is over).
   * - nothing locked → finalize as 0 m with `timedOut: true`, then advance;
   * - something locked → advance keeping the locked score.
   */
  expire(): void {
    if (this.state().completed) {
      this.stopTimer();
      return;
    }
    const index = this.state().currentQuestionIndex;
    const guesses = [...this.currentGuesses()];
    const locked = this.phase() === 'locked' ? this.lockedAnswer() : null;

    this.phase.set('expired');

    if (locked) {
      this.pushFinal({
        index,
        correct: true,
        meters: locked.meters,
        entityId: locked.entityId,
        entityName: locked.entityName,
        tier: locked.tier,
        guessedName: locked.guessedName,
        guesses,
        locked: true,
      });
      return;
    }

    this.pushFinal({
      index,
      correct: false,
      meters: 0,
      guessedName: guesses[guesses.length - 1] ?? '',
      timedOut: true,
      guesses,
      locked: false,
    });
  }

  /**
   * Explicit advance after a lock (the "Next" button). No-op unless the current
   * question is locked — a wrong guess can never advance the run.
   */
  nextQuestion(): void {
    if (this.state().completed) return;
    if (this.phase() !== 'locked') return;
    const locked = this.lockedAnswer();
    if (!locked) return;

    const index = this.state().currentQuestionIndex;
    this.pushFinal({
      index,
      correct: true,
      meters: locked.meters,
      entityId: locked.entityId,
      entityName: locked.entityName,
      tier: locked.tier,
      guessedName: locked.guessedName,
      guesses: [...this.currentGuesses()],
      locked: true,
    });
  }

  /** Called by the play page when a new UTC day starts (or storage held another day). */
  resetForNewDate(date = todayUtc()): void {
    this.today.set(date);
    this.stopTimer();
    this.state.set(initialState(date));
    this.secondsLeft.set(null);
    this.currentGuesses.set([]);
    this.lockedAnswer.set(null);
    this.phase.set('idle');
  }

  /** Drop stored progress entirely (fresh state for today). */
  clearToday(): void {
    this.resetForNewDate(this.today());
  }

  /* ---- timer ---- */

  /**
   * Start (or resume) the 30 s countdown for the current question.
   * Wall-clock based: throttled tabs still expire on time.
   */
  startTimer(): void {
    if (this.state().completed) return;
    if (this.ticker !== null) return; // already counting down
    if (this.phase() === 'expired') return;

    const remaining = this.secondsLeft();
    if (remaining !== null) {
      // Resume an interrupted window (e.g. the player navigated away and came back)
      // where it left off instead of granting a fresh 30 s.
      this.startedAt = Date.now() - (QUESTION_SECONDS - remaining) * 1000;
      this.ticker = setInterval(() => this.tick(), 250);
      return;
    }

    // Fresh window: guessing (or locked if somehow resumed) starts at 30 s.
    if (this.phase() === 'idle') this.phase.set('guessing');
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
      // Time is up: finalize (0 m timeout or locked score) and advance.
      this.expire();
    }
  }

  /* ---- internals ---- */

  /** Finalize the current question and move on, resetting the per-question draft. */
  private pushFinal(entry: QuestionResult): void {
    this.stopTimer();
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
    this.currentGuesses.set([]);
    this.lockedAnswer.set(null);
    this.phase.set('idle');
  }

  /** Load today's progress from storage; stale/invalid shapes are discarded. */
  private restore(): ProgressState {
    const date = todayUtc();
    const stored = this.storage.read<ProgressState>('progress');
    if (
      stored &&
      stored.date === date &&
      Array.isArray(stored.results) &&
      stored.results.length <= QUESTION_COUNT &&
      typeof stored.currentQuestionIndex === 'number' &&
      stored.currentQuestionIndex >= 0 &&
      stored.currentQuestionIndex <= QUESTION_COUNT &&
      !stored.completed
    ) {
      // Resume mid-run only if it is really today's run.
      return {
        ...initialState(date),
        ...stored,
        date,
        results: stored.results.map((r) => normalizeResult(r)),
      };
    }
    if (
      stored &&
      stored.date === date &&
      Array.isArray(stored.results) &&
      stored.completed
    ) {
      // Completed earlier today — keep so the play page can show results.
      return {
        ...initialState(date),
        ...stored,
        date,
        results: stored.results.map((r) => normalizeResult(r)),
      };
    }
    return initialState(date);
  }
}

/** Backfill `guesses` / `locked` for results saved by the one-shot version. */
function normalizeResult(raw: QuestionResult): QuestionResult {
  const r = (raw ?? {}) as Partial<QuestionResult>;
  const guesses = Array.isArray(r.guesses)
    ? r.guesses.filter((g): g is string => typeof g === 'string')
    : typeof r.guessedName === 'string' && r.guessedName !== ''
      ? [r.guessedName]
      : [];
  const correct = r.correct === true;
  return {
    index: typeof r.index === 'number' ? r.index : 0,
    entityId: typeof r.entityId === 'string' ? r.entityId : undefined,
    entityName: typeof r.entityName === 'string' ? r.entityName : undefined,
    tier: typeof r.tier === 'number' ? r.tier : undefined,
    meters: typeof r.meters === 'number' ? r.meters : 0,
    correct,
    guessedName:
      typeof r.guessedName === 'string'
        ? r.guessedName
        : (guesses[guesses.length - 1] ?? ''),
    timedOut: r.timedOut === true ? true : undefined,
    guesses,
    locked: typeof r.locked === 'boolean' ? r.locked : correct,
  };
}
