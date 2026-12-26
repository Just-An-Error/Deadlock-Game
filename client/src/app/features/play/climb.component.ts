import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  OnDestroy,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AscentBackdropComponent } from './ascent-backdrop.component';
import { ApiService, describeApiError } from '../../core/services/api.service';
import {
  ProgressService,
  QUESTION_COUNT,
  QUESTION_SECONDS,
  QuestionResult,
} from '../../core/services/progress.service';
import { HistoryService } from '../../core/services/history.service';
import { LanguageService } from '../../core/services/language.service';
import { StorageService } from '../../core/services/storage.service';
import {
  AnswersResponse,
  DailyDto,
  GuessResponse,
  SUMMIT_METERS,
  TIER_COLORS,
  TIER_METERS,
  TIER_NAMES,
} from '../../core/models/api.models';
import { todayUtc } from '../../core/util/uptime';

type Phase = 'loading' | 'question' | 'results';
type ToastKind = 'wrong' | 'error';
type DotState = 'hit' | 'miss' | 'current' | 'empty';

interface Toast {
  kind: ToastKind;
  message?: string;
}

interface TimeoutFlash {
  index: number;
}

interface DotView {
  index: number;
  state: DotState;
  color: string | null;
}

/** Share-grid geometric glyphs per tier (no emojis). */
const TIER_GLYPH = ['·', '▫', '▪', '◇', '◈', '◆', '✦'] as const;
const MISS_GLYPH = '—';

const RING_RADIUS = 36;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/** Inline "not accepted" toast lifetime (ms). */
const WRONG_TOAST_MS = 900;
/** API errors (429 / network) linger a bit longer. */
const ERROR_TOAST_MS = 2800;
/** How long the "time's up" beat stays before the next question appears. */
const TIMEOUT_FLASH_MS = 1200;
const SHAKE_MS = 420;
/** History chips shown before collapsing into "+N more". */
const MAX_VISIBLE_ATTEMPTS = 6;
/** Highest tier payout — the full width of the meters bar. */
const MAX_TIER_METERS = TIER_METERS[TIER_METERS.length - 1];

@Component({
  selector: 'app-climb',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, AscentBackdropComponent],
  templateUrl: './climb.component.html',
  styleUrl: './climb.component.scss',
})
export class ClimbComponent implements AfterViewInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly history = inject(HistoryService);
  private readonly storage = inject(StorageService);
  private readonly injector = inject(Injector);
  readonly progress = inject(ProgressService);
  readonly i18n = inject(LanguageService);

  /* ---- view refs ---- */
  private readonly answerInput = viewChild<ElementRef<HTMLInputElement>>('answerInput');
  private readonly nextBtn = viewChild<ElementRef<HTMLButtonElement>>('nextBtn');

  /* ---- state ---- */
  readonly phase = signal<Phase>('loading');
  readonly daily = signal<DailyDto | null>(null);
  readonly loadError = signal('');

  readonly guess = signal('');
  private readonly pendingId = signal<number | null>(null);
  private pendingSeq = 0;
  readonly pending = computed(() => this.pendingId() !== null);

  /** Transient inline messages ("not accepted", API errors). */
  readonly toast = signal<Toast | null>(null);
  /** "Did you mean X?" chip for the latest wrong guess, if the API offered one. */
  readonly suggestion = signal<string | null>(null);
  /** Brief "time's up" beat shown while the service has already advanced. */
  readonly timeoutFlash = signal<TimeoutFlash | null>(null);
  readonly shake = signal(false);

  readonly answers = signal<AnswersResponse | null>(null);
  readonly answersError = signal(false);
  readonly copied = signal(false);

  private statsReported = false;
  private lastSeenResults = 0;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private flashTimer: ReturnType<typeof setTimeout> | null = null;
  private shakeTimer: ReturnType<typeof setTimeout> | null = null;

  /* ---- computed ---- */
  readonly summit = SUMMIT_METERS;
  readonly questionCount = QUESTION_COUNT;
  readonly ringCircumference = RING_CIRCUMFERENCE;

  readonly currentQuestion = computed(() => {
    const daily = this.daily();
    const idx = this.progress.currentQuestionIndex();
    return daily?.questions?.[idx] ?? null;
  });

  /** During the brief "time's up" beat, keep showing the question that just expired. */
  readonly displayedIndex = computed(
    () => this.timeoutFlash()?.index ?? this.progress.currentQuestionIndex(),
  );

  readonly displayedQuestion = computed(() => {
    const daily = this.daily();
    return daily?.questions?.[this.displayedIndex()] ?? null;
  });

  readonly prompt = computed(() => {
    const q = this.displayedQuestion();
    if (!q) return '';
    return this.i18n.lang() === 'it' ? q.promptIt || q.prompt : q.prompt;
  });

  /** Seconds left in the window — visible while guessing AND after a lock. */
  readonly secondsLeft = computed(() => this.progress.secondsLeft() ?? 0);
  readonly urgent = computed(
    () => this.secondsLeft() <= 5 && this.progress.phase() !== 'idle',
  );
  readonly ringOffset = computed(() => {
    const ratio = Math.min(1, Math.max(0, this.secondsLeft() / QUESTION_SECONDS));
    return RING_CIRCUMFERENCE * (1 - ratio);
  });

  /** The locked answer for the current question (null while still guessing). */
  readonly lockedAnswer = computed(() =>
    this.progress.phase() === 'locked' ? this.progress.lockedAnswer() : null,
  );

  readonly isLastQuestion = computed(
    () => this.progress.currentQuestionIndex() >= QUESTION_COUNT - 1,
  );

  readonly results = computed(() => this.progress.results());
  readonly altitude = computed(() => this.progress.altitude());
  /** Increments on each locked answer to trigger the upward zip-line surge burst. */
  readonly surgeCount = signal(0);
  readonly surgeColor = computed(() => {
    const la = this.lockedAnswer();
    return la?.tier ? this.tierColor(la.tier) : '#e2c299';
  });

  /** Deadlock-themed altitude zone label matching the canvas palette transitions. */
  readonly zoneName = computed(() => {
    const alt = this.displayedAltitude();
    const isIt = this.i18n.lang() === 'it';
    if (alt >= 9000) return isIt ? 'Fenditura Astrale' : 'Astral Rift';
    if (alt >= 6000) return isIt ? 'Guglia Centrale' : 'Mid-Town Spire';
    if (alt >= 3000) return isIt ? 'Binari Sopraelevati' : 'Elevated Tracks';
    return isIt ? 'Metro e Strade' : 'Subway & Street';
  });

  readonly zoneTicks = [
    { meters: 3000, percent: 25 },
    { meters: 6000, percent: 50 },
    { meters: 9000, percent: 75 },
    { meters: SUMMIT_METERS, percent: 100 },
  ] as const;

  readonly summitReached = computed(() => this.altitude() >= SUMMIT_METERS);
  readonly summitGap = computed(() => Math.max(0, SUMMIT_METERS - this.altitude()));
  readonly altitudeRatio = computed(() =>
    Math.min(1, this.altitude() / SUMMIT_METERS),
  );

  /* ---- interactive tower ---- */

  /** Number shown on the tower: finalized altitude plus the answer being locked. */
  readonly displayedAltitude = computed(
    () => this.altitude() + (this.lockedAnswer()?.meters ?? 0),
  );

  /** 0..100 position of the climber inside the tower (clamped at the summit). */
  readonly towerPercent = computed(() =>
    Math.min(100, Math.max(0, (this.displayedAltitude() / SUMMIT_METERS) * 100)),
  );

  /** Altitude bands drawn as thin ticks on the tower rail. */
  readonly towerTicks = [25, 50, 75].map((percent) => ({
    percent,
    meters: Math.round((SUMMIT_METERS * percent) / 100),
  }));

  /** Screen-reader description of the current climb position. */
  readonly towerAria = computed(() =>
    this.t('play.tower.aria', { n: this.animatedAltitude(), summit: SUMMIT_METERS }),
  );

  /** Tweened altitude for the tower label (the marker itself moves via CSS). */
  readonly animatedAltitude = signal(0);
  private altitudeRaf: number | null = null;

  /**
   * Struck-through attempts for the question on screen: everything tried so far,
   * minus the accepted attempt once the answer is locked (shown in the reveal).
   */
  readonly attempts = computed<readonly string[]>(() => {
    const flash = this.timeoutFlash();
    if (flash) return this.playerResult(flash.index)?.guesses ?? [];
    const all = this.progress.currentGuesses();
    return this.lockedAnswer() ? all.slice(0, -1) : all;
  });

  readonly visibleAttempts = computed<readonly string[]>(() => {
    const all = this.attempts();
    return all.length <= MAX_VISIBLE_ATTEMPTS
      ? all
      : all.slice(all.length - MAX_VISIBLE_ATTEMPTS);
  });

  readonly hiddenAttempts = computed(() =>
    Math.max(0, this.attempts().length - MAX_VISIBLE_ATTEMPTS),
  );

  readonly dots = computed<readonly DotView[]>(() => {
    const results = this.results();
    const current = this.progress.currentQuestionIndex();
    const completed = this.progress.completed();
    return Array.from({ length: QUESTION_COUNT }, (_, index) => {
      const r = results.find((x) => x.index === index);
      if (r) {
        return r.correct && r.tier
          ? { index, state: 'hit' as const, color: this.tierColor(r.tier) }
          : { index, state: 'miss' as const, color: null };
      }
      if (!completed && index === current && this.phase() === 'question') {
        return { index, state: 'current' as const, color: null };
      }
      return { index, state: 'empty' as const, color: null };
    });
  });

  readonly streak = computed(() => this.history.streak());

  readonly shareText = computed(() => {
    const daily = this.daily();
    const grid = this.results()
      .map((r) =>
        r.correct && r.tier
          ? TIER_GLYPH[Math.min(7, Math.max(1, r.tier)) - 1]
          : MISS_GLYPH,
      )
      .join(' ');
    // Share the real origin instead of a hardcoded domain that may not exist yet.
    const site = typeof location !== 'undefined' ? location.origin : '';
    const lines = [
      `${this.t('share.headline')} — ${this.t('home.day')} ${daily?.dayNumber ?? '—'}`,
      this.t('share.score', { n: this.altitude() }),
      grid,
      this.streak() > 0 ? this.t('share.streak', { n: this.streak() }) : '',
      site,
    ].filter((l) => l !== '');
    return lines.join('\n');
  });

  protected t(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
  }

  protected tierColor(tier: number): string {
    return TIER_COLORS[Math.min(7, Math.max(1, tier)) - 1];
  }

  protected tierName(tier: number): string {
    return TIER_NAMES[Math.min(7, Math.max(1, tier)) - 1];
  }

  /** Width (0..100) of the reward meters bar for a locked answer. */
  protected meterPercent(meters: number): number {
    return Math.max(0, Math.min(100, (meters / MAX_TIER_METERS) * 100));
  }

  protected dotLabel(dot: DotView): string {
    const base = `${this.t('play.question')} ${dot.index + 1}`;
    if (dot.state === 'miss') return `${base}: ${this.t('play.missed')}`;
    if (dot.state === 'current') return `${base}: ${this.t('play.current')}`;
    if (dot.state === 'empty') return `${base}: ${this.t('play.unanswered')}`;
    const r = this.results().find((x) => x.index === dot.index);
    const detail =
      r?.tier !== undefined
        ? `${this.tierName(r.tier)}, ${this.t('play.metersGained', { n: r.meters })}`
        : '';
    return `${base}: ${detail}`;
  }

  constructor() {
    // Animate the tower counter whenever the displayed altitude changes.
    effect(() => this.animateAltitude(this.displayedAltitude()));

    // Auto-advance from the countdown (timeout or a clock that ran out after a lock)
    // arrives here because ProgressService owns the window. Local actions ("Next")
    // sync `lastSeenResults` themselves so they are never mistaken for a timeout.
    effect(() => {
      const results = this.progress.results();
      if (results.length === this.lastSeenResults) return;
      const grew = results.length > this.lastSeenResults;
      this.lastSeenResults = results.length;
      if (!grew || this.phase() !== 'question') return;
      const last = results[results.length - 1];
      this.onWindowClosed(last);
    });

    // UTC-day rollover (tab slept past midnight): reset and refetch.
    effect((onCleanup) => {
      this.progress.today(); // dependency: current stored "today"
      const check = () => {
        const now = todayUtc();
        if (now !== this.progress.today()) {
          this.startNewDay(now);
        }
      };
      const onVisible = () => {
        if (document.visibilityState === 'visible') check();
      };
      document.addEventListener('visibilitychange', onVisible);
      onCleanup(() => document.removeEventListener('visibilitychange', onVisible));
    });

    void this.loadDay();
  }

  ngAfterViewInit(): void {
    if (this.phase() === 'question' && this.progress.phase() !== 'locked') {
      this.answerInput()?.nativeElement.focus();
    }
  }

  ngOnDestroy(): void {
    this.progress.stopTimer();
    this.clearToastTimer();
    this.clearFlashTimer();
    this.clearShakeTimer();
    if (this.altitudeRaf !== null) {
      cancelAnimationFrame(this.altitudeRaf);
      this.altitudeRaf = null;
    }
  }

  /* ---- data loading ---- */

  private async loadDay(): Promise<void> {
    this.phase.set('loading');
    this.loadError.set('');
    this.resetLocalUi();
    const date = this.progress.today();
    try {
      const dto = await this.api.getDaily(date);
      // Ignore a response that resolved after a day rollover.
      if (dto.date !== this.progress.today()) {
        this.startNewDay(this.progress.today());
        return;
      }
      this.daily.set(dto);
      this.lastSeenResults = this.progress.results().length;
      if (this.progress.isTodayCompleted()) {
        this.enterResults();
      } else {
        this.phase.set('question');
        this.beginQuestion();
      }
    } catch (err) {
      this.loadError.set(describeApiError(err).message);
      this.phase.set('question'); // show error inside question shell
    }
  }

  protected retryLoad(): void {
    void this.loadDay();
  }

  /** Clear today's saved run so the player can replay immediately. */
  protected playAgain(): void {
    this.startNewDay(this.progress.today());
  }

  private startNewDay(date: string): void {
    this.surgeCount.set(0);
    this.progress.resetForNewDate(date);
    this.daily.set(null);
    this.answers.set(null);
    this.answersError.set(false);
    this.copied.set(false);
    this.resetLocalUi();
    this.statsReported = false;
    this.lastSeenResults = 0;
    void this.loadDay();
  }

  /* ---- window flow ---- */

  /**
   * Reveal the current question (or the results) and open its 30 s window.
   * Called on first load, after "Next", and after a window closes on the clock.
   */
  private beginQuestion(): void {
    this.resetLocalUi();
    if (this.progress.completed()) {
      this.enterResults();
      return;
    }
    this.progress.startTimer();
    const locked = this.lockedAnswer();
    if (locked) this.guess.set(locked.entityName ?? locked.guessedName);
    this.focusAfterRender(locked ? 'next' : 'input');
  }

  /** ProgressService finalized the current question from the countdown. */
  private onWindowClosed(last: QuestionResult): void {
    if (last.locked && last.correct) {
      // The clock ran out on a locked answer → keep the score and move on.
      this.beginQuestion();
      return;
    }
    if (!last.timedOut) {
      this.beginQuestion();
      return;
    }
    // Nothing was locked when time ran out: show "time's up" for a beat.
    this.resetLocalUi();
    this.timeoutFlash.set({ index: last.index });
    this.flashTimer = setTimeout(() => {
      this.flashTimer = null;
      this.beginQuestion();
    }, TIMEOUT_FLASH_MS);
  }

  /* ---- gameplay ---- */

  protected async submit(): Promise<void> {
    if (this.phase() !== 'question' || this.timeoutFlash() !== null) return;
    if (this.pending()) return;
    if (this.progress.completed() || this.progress.phase() !== 'guessing') return;
    const q = this.currentQuestion();
    const daily = this.daily();
    const text = this.guess().trim();
    if (!q || !daily || text === '') return;

    const index = q.index;
    const date = daily.date;
    const token = ++this.pendingSeq;
    this.pendingId.set(token);
    this.clearToast();
    this.suggestion.set(null);

    let resp: GuessResponse | null = null;
    let errorMessage = '';
    try {
      resp = await this.api.guess(date, index, text);
    } catch (err) {
      errorMessage = describeApiError(err).message;
    }

    // Drop the pending flag for this attempt before touching focus / UI.
    if (this.pendingId() === token) this.pendingId.set(null);

    // Stale response guards: day rolled over, the window expired, or the
    // question already advanced / locked while the request was in flight.
    if (this.phase() !== 'question' || this.timeoutFlash() !== null) return;
    if (this.daily()?.date !== date || this.progress.today() !== date) return;
    if (this.progress.completed()) return;
    if (this.progress.currentQuestionIndex() !== index) return;
    if (this.progress.phase() !== 'guessing') return;

    if (resp === null) {
      // API error (429 / network / 5xx): keep the typed text so Enter retries.
      this.showToast(
        { kind: 'error', message: errorMessage || this.t('generic.error') },
        ERROR_TOAST_MS,
      );
      this.focusInput(true);
      return;
    }

    if (resp.correct) {
      // Lock the answer: tier badge + meters appear, the input is disabled.
      // The timer keeps running; "Next" continues early, otherwise expire() advances.
      this.progress.recordGuess(index, text, {
        correct: true,
        entity: resp.entity,
        meters: resp.meters,
      });
      const locked = this.progress.lockedAnswer();
      this.guess.set(locked?.entityName ?? text);
      this.suggestion.set(null);
      this.clearShake();
      this.surgeCount.update((n) => n + 1);
      this.focusAfterRender('next');
      return;
    }

    // Wrong guess (or close typo): record the attempt and NEVER advance.
    // Input clears immediately, focus stays, the timer keeps running.
    this.progress.recordGuess(index, text, { correct: false });
    this.clearAndFocusInput();
    this.triggerShake();
    this.showToast({ kind: 'wrong' }, WRONG_TOAST_MS);
    if (resp.suggestion?.name) this.suggestion.set(resp.suggestion.name);
  }

  /** Clicking "Did you mean X?" fills the input and re-submits. */
  protected acceptSuggestion(): void {
    if (this.pending() || this.phase() !== 'question' || this.timeoutFlash() !== null) {
      return;
    }
    if (this.progress.phase() !== 'guessing') return;
    const name = this.suggestion();
    if (!name) return;
    this.suggestion.set(null);
    this.guess.set(name);
    const el = this.answerInput()?.nativeElement;
    if (el) el.value = name;
    void this.submit();
  }

  /** "Next" — only reachable after a lock; continues early or shows the results. */
  protected next(): void {
    if (this.phase() !== 'question') return;
    if (this.progress.phase() !== 'locked') return;
    this.progress.nextQuestion();
    // Our own advance: keep the watcher in sync so it is not read as a timeout.
    this.lastSeenResults = this.progress.results().length;
    this.beginQuestion();
  }

  protected onInput(value: string): void {
    this.guess.set(value);
    if (this.suggestion() !== null) this.suggestion.set(null);
  }

  /** Enter submits, Escape clears the field. */
  protected onInputKeydown(event: KeyboardEvent): void {
    if (event.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      if (!this.pending()) void this.submit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.guess.set('');
      const el = this.answerInput()?.nativeElement;
      if (el) el.value = '';
    }
  }

  /* ---- UI helpers ---- */

  private clearAndFocusInput(): void {
    this.guess.set('');
    const el = this.answerInput()?.nativeElement;
    if (el) el.value = '';
    this.focusInput(false);
  }

  private focusInput(select: boolean): void {
    const el = this.answerInput()?.nativeElement;
    if (!el) return;
    el.focus();
    if (select) el.select();
  }

  /** Focus the input (or the Next button when locked) once the DOM has rendered. */
  private focusAfterRender(target: 'input' | 'next'): void {
    afterNextRender(
      () => {
        if (this.phase() !== 'question') return;
        if (target === 'next') {
          this.nextBtn()?.nativeElement.focus();
        } else {
          this.answerInput()?.nativeElement.focus();
        }
      },
      { injector: this.injector },
    );
  }

  private showToast(toast: Toast, durationMs: number): void {
    this.clearToastTimer();
    this.toast.set(toast);
    this.toastTimer = setTimeout(() => {
      this.toastTimer = null;
      this.toast.set(null);
    }, durationMs);
  }

  private clearToast(): void {
    this.clearToastTimer();
    this.toast.set(null);
  }

  private clearToastTimer(): void {
    if (this.toastTimer !== null) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
  }

  private clearFlashTimer(): void {
    if (this.flashTimer !== null) {
      clearTimeout(this.flashTimer);
      this.flashTimer = null;
    }
  }

  private clearShakeTimer(): void {
    if (this.shakeTimer !== null) {
      clearTimeout(this.shakeTimer);
      this.shakeTimer = null;
    }
  }

  private clearShake(): void {
    this.clearShakeTimer();
    this.shake.set(false);
  }

  /** Smoothly count the tower label toward a new altitude (850 ms, ease-out cubic). */
  private animateAltitude(target: number): void {
    if (typeof requestAnimationFrame !== 'function') {
      this.animatedAltitude.set(target);
      return;
    }
    if (this.altitudeRaf !== null) {
      cancelAnimationFrame(this.altitudeRaf);
      this.altitudeRaf = null;
    }
    // untracked: the effect that calls this must not re-run on every frame of the tween.
    const from = untracked(() => this.animatedAltitude());
    if (from === target) return;

    const start = performance.now();
    const duration = 850;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      this.animatedAltitude.set(Math.round(from + (target - from) * eased));
      if (t < 1) {
        this.altitudeRaf = requestAnimationFrame(step);
      } else {
        this.altitudeRaf = null;
        this.animatedAltitude.set(target);
      }
    };
    this.altitudeRaf = requestAnimationFrame(step);
  }

  private triggerShake(): void {
    this.clearShakeTimer();
    this.shake.set(false);
    // Re-add the class on the next frame so consecutive misses replay the shake.
    requestAnimationFrame(() => {
      this.shake.set(true);
      this.shakeTimer = setTimeout(() => {
        this.shakeTimer = null;
        this.shake.set(false);
      }, SHAKE_MS);
    });
  }

  /** Clear everything tied to the question on screen (not the finalized results). */
  private resetLocalUi(): void {
    this.clearToastTimer();
    this.clearFlashTimer();
    this.clearShakeTimer();
    this.guess.set('');
    this.toast.set(null);
    this.suggestion.set(null);
    this.timeoutFlash.set(null);
    this.shake.set(false);
    this.pendingId.set(null);
  }

  /* ---- results ---- */

  private finishRun(): void {
    const date = this.progress.today();
    const results = this.progress.results();
    if (results.length >= QUESTION_COUNT) {
      this.history.recordRun(
        date,
        this.altitude(),
        results.map((r) => (r.correct && r.tier ? r.tier : 0)),
      );
      if (!this.statsReported) {
        this.statsReported = true;
        this.api.reportComplete(
          date,
          this.altitude(),
          results.map((r) => ({
            index: r.index,
            entityId: r.entityId,
            tier: r.tier,
          })),
        );
      }
    }
  }

  private enterResults(): void {
    this.progress.stopTimer();
    this.resetLocalUi();
    this.finishRun(); // covers resumed runs that were never recorded
    this.phase.set('results');
    if (!this.answers() && !this.answersError()) void this.fetchAnswers();
  }

  protected async fetchAnswers(): Promise<void> {
    this.answersError.set(false);
    try {
      const resp = await this.api.getAnswers(this.progress.today());
      if (resp.date === this.progress.today()) this.answers.set(resp);
    } catch {
      this.answersError.set(true);
    }
  }

  protected reviewFor(index: number) {
    return this.answers()?.questions.find((q) => q.index === index) ?? null;
  }

  protected playerResult(index: number): QuestionResult | undefined {
    return this.results().find((r) => r.index === index);
  }

  /** Failed attempts of a finished question (the accepted one is shown separately). */
  protected triedAttempts(result: QuestionResult): readonly string[] {
    const guesses = result.guesses ?? [];
    return result.correct ? guesses.slice(0, -1) : guesses;
  }

  protected blurb(entity: { blurb: string; blurbIt: string }): string {
    return this.i18n.lang() === 'it' ? entity.blurbIt || entity.blurb : entity.blurb;
  }

  /* ---- share ---- */

  protected async copyShare(): Promise<void> {
    const text = this.shareText();
    const ok = await this.copyToClipboard(text);
    this.copied.set(ok);
    if (ok) setTimeout(() => this.copied.set(false), 2000);
  }

  private async copyToClipboard(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback for non-secure contexts / denied permission.
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
      } catch {
        return false;
      }
    }
  }

  protected readonly consentAsked = () => this.storage.consent$() !== null;
}
