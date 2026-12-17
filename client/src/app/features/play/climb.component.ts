import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService, describeApiError } from '../../core/services/api.service';
import {
  ProgressService,
  QuestionResult,
} from '../../core/services/progress.service';
import { HistoryService } from '../../core/services/history.service';
import { LanguageService } from '../../core/services/language.service';
import { StorageService } from '../../core/services/storage.service';
import {
  AnswersResponse,
  DailyDto,
  SUMMIT_METERS,
  TIER_COLORS,
  TIER_NAMES,
} from '../../core/models/api.models';
import { todayUtc } from '../../core/util/uptime';

type Phase = 'loading' | 'question' | 'results';

interface Feedback {
  index: number;
  kind: 'correct' | 'wrong' | 'suggestion' | 'timeout' | 'skipped' | 'error';
  entityName?: string;
  tier?: number;
  meters?: number;
  suggestionName?: string;
  message?: string;
}

/** Share-grid emoji per tier (original choice, no game assets). */
const TIER_EMOJI = ['⚪', '🟤', '🟢', '🔵', '🟣', '🟠', '🟡'] as const;
const MISS_EMOJI = '⬛';

const RING_RADIUS = 26;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

@Component({
  selector: 'app-climb',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './climb.component.html',
  styleUrl: './climb.component.scss',
})
export class ClimbComponent implements AfterViewInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly history = inject(HistoryService);
  private readonly storage = inject(StorageService);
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
  readonly pending = signal(false);
  readonly feedback = signal<Feedback | null>(null);
  readonly shake = signal(false);

  readonly answers = signal<AnswersResponse | null>(null);
  readonly answersError = signal(false);
  readonly copied = signal(false);

  private statsReported = false;
  private lastSeenResults = 0;

  /* ---- computed ---- */
  readonly summit = SUMMIT_METERS;

  readonly currentQuestion = computed(() => {
    const daily = this.daily();
    const idx = this.progress.currentQuestionIndex();
    return daily?.questions?.[idx] ?? null;
  });

  /** While feedback is shown, keep displaying the answered question. */
  readonly displayedIndex = computed(() => {
    const fb = this.feedback();
    return fb ? fb.index : this.progress.currentQuestionIndex();
  });

  readonly displayedQuestion = computed(() => {
    const daily = this.daily();
    return daily?.questions?.[this.displayedIndex()] ?? null;
  });

  readonly prompt = computed(() => {
    const q = this.displayedQuestion();
    if (!q) return '';
    return this.i18n.lang() === 'it' ? q.promptIt || q.prompt : q.prompt;
  });

  readonly secondsLeft = computed(() => this.progress.secondsLeft() ?? 0);
  readonly ringOffset = computed(
    () => RING_CIRCUMFERENCE * (1 - this.secondsLeft() / 30),
  );
  readonly ringCircumference = RING_CIRCUMFERENCE;

  readonly results = computed(() => this.progress.results());
  readonly altitude = computed(() => this.progress.altitude());
  readonly summitReached = computed(() => this.altitude() >= SUMMIT_METERS);
  readonly summitGap = computed(() => Math.max(0, SUMMIT_METERS - this.altitude()));
  readonly altitudeRatio = computed(
    () => Math.min(1, this.altitude() / SUMMIT_METERS),
  );

  readonly streak = computed(() => this.history.streak());

  readonly shareText = computed(() => {
    const daily = this.daily();
    const grid = this.results()
      .map((r) => (r.correct && r.tier ? TIER_EMOJI[r.tier - 1] : MISS_EMOJI))
      .join('');
    const lines = [
      `🏔️ ${this.t('share.headline')}`,
      `${this.t('home.day')} ${daily?.dayNumber ?? '—'} — ${this.t('share.score', { n: this.altitude() })}`,
      grid,
      this.streak() > 0
        ? `🔥 ${this.t('share.streak', { n: this.streak() })}`
        : '',
      this.t('share.url'),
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

  constructor() {
    // Watch for new results appearing without local feedback (30 s timeout
    // fires inside ProgressService). MUST be created before the timer effect.
    effect(() => {
      const results = this.progress.results();
      if (results.length === this.lastSeenResults) return;
      const grew = results.length > this.lastSeenResults;
      this.lastSeenResults = results.length;
      if (!grew) return;
      if (this.feedback()) {
        this.progress.stopTimer();
        return; // feedback already shown by the submit flow
      }
      const last = results[results.length - 1];
      this.feedback.set(this.feedbackFor(last));
      this.progress.stopTimer();
      setTimeout(() => this.nextBtn()?.nativeElement.focus(), 0);
    });

    // Timer lifecycle: run only while an unanswered question is on screen.
    effect(() => {
      const ready =
        this.phase() === 'question' &&
        this.daily() !== null &&
        this.feedback() === null &&
        !this.pending() &&
        !this.progress.completed() &&
        this.progress.secondsLeft() === null;
      if (ready) this.progress.startTimer();
    });

    // UTC-day rollover (tab slept past midnight): reset and refetch.
    effect(() => {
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
      return () => document.removeEventListener('visibilitychange', onVisible);
    });

    void this.loadDay();
  }

  ngAfterViewInit(): void {
    if (this.phase() === 'question') this.answerInput()?.nativeElement.focus();
  }

  ngOnDestroy(): void {
    this.progress.stopTimer();
  }

  /* ---- data loading ---- */

  private async loadDay(): Promise<void> {
    this.phase.set('loading');
    this.loadError.set('');
    const date = this.progress.today();
    try {
      const dto = await this.api.getDaily(date);
      // Ignore a response that resolved after a day rollover.
      if (dto.date !== this.progress.today()) {
        this.startNewDay(this.progress.today());
        return;
      }
      this.daily.set(dto);
      if (this.progress.isTodayCompleted()) {
        this.enterResults();
      } else {
        this.lastSeenResults = this.progress.results().length;
        this.feedback.set(null);
        this.phase.set('question');
      }
    } catch (err) {
      this.loadError.set(describeApiError(err).message);
      this.phase.set('question'); // show error inside question shell
    }
  }

  protected retryLoad(): void {
    void this.loadDay();
  }

  private startNewDay(date: string): void {
    this.progress.resetForNewDate(date);
    this.daily.set(null);
    this.answers.set(null);
    this.feedback.set(null);
    this.guess.set('');
    this.statsReported = false;
    this.lastSeenResults = 0;
    void this.loadDay();
  }

  /* ---- gameplay ---- */

  protected async submit(): Promise<void> {
    if (this.pending() || this.feedback() || this.phase() !== 'question') return;
    const q = this.currentQuestion();
    const daily = this.daily();
    const text = this.guess().trim();
    if (!q || !daily || text === '') return;

    const index = q.index;
    this.pending.set(true);
    try {
      const resp = await this.api.guess(daily.date, index, text);
      if (this.progress.currentQuestionIndex() !== index || this.progress.completed()) {
        return; // stale response (timeout fired meanwhile) — ignore
      }
      if (resp.correct) {
        this.progress.lockIn({
          index,
          correct: true,
          entity: resp.entity,
          meters: resp.meters,
          guessedName: text,
        });
        this.feedback.set({
          index,
          kind: 'correct',
          entityName: resp.entity?.name,
          tier: resp.entity?.tier,
          meters: resp.meters,
        });
      } else if (resp.suggestion) {
        this.feedback.set({
          index,
          kind: 'suggestion',
          suggestionName: resp.suggestion.name,
        });
        this.triggerShake();
      } else {
        this.progress.lockIn({ index, correct: false, guessedName: text });
        this.feedback.set({ index, kind: 'wrong' });
        this.triggerShake();
      }
      if (this.progress.completed()) this.finishRun();
      setTimeout(() => this.nextBtn()?.nativeElement.focus(), 0);
    } catch (err) {
      this.feedback.set({
        index,
        kind: 'error',
        message: describeApiError(err).message,
      });
    } finally {
      this.pending.set(false);
    }
  }

  protected skipQuestion(): void {
    if (this.pending() || this.feedback() || this.phase() !== 'question') return;
    const index = this.progress.currentQuestionIndex();
    this.progress.skip(false);
    this.feedback.set({ index, kind: 'skipped' });
    if (this.progress.completed()) this.finishRun();
    setTimeout(() => this.nextBtn()?.nativeElement.focus(), 0);
  }

  protected acceptSuggestion(): void {
    const fb = this.feedback();
    if (fb?.kind !== 'suggestion' || !fb.suggestionName) return;
    this.feedback.set(null);
    this.guess.set(fb.suggestionName);
    void this.submit();
  }

  protected next(): void {
    if (this.progress.completed()) {
      this.enterResults();
      return;
    }
    this.feedback.set(null);
    this.guess.set('');
    setTimeout(() => this.answerInput()?.nativeElement.focus(), 0);
  }

  /** Submit on Enter (keydown.enter) — no form element needed. */
  protected onInputKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (this.feedback()) {
        this.next();
      } else {
        void this.submit();
      }
    }
  }

  private triggerShake(): void {
    this.shake.set(false);
    // retrigger CSS animation on consecutive misses
    requestAnimationFrame(() => this.shake.set(true));
  }

  private feedbackFor(result: QuestionResult): Feedback {
    if (result.timedOut) return { index: result.index, kind: 'timeout' };
    if (result.correct && result.tier) {
      return {
        index: result.index,
        kind: 'correct',
        entityName: result.entityName,
        tier: result.tier,
        meters: result.meters,
      };
    }
    return { index: result.index, kind: 'skipped' };
  }

  /* ---- results ---- */

  private finishRun(): void {
    const date = this.progress.today();
    const results = this.progress.results();
    if (results.length >= 7) {
      this.history.recordRun(
        date,
        this.altitude(),
        results.filter((r) => r.correct && r.tier).map((r) => r.tier as number),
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
