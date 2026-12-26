/**
 * Soulspire API contract v1 — mirrors docs/api-contract.md. BINDING.
 * Do not change shapes without updating the contract doc.
 */

export interface TierInfo {
  tier: number; // 1..7
  name: string;
  meters: number;
}

export interface QuestionDto {
  index: number; // 0..6
  prompt: string; // English
  promptIt: string; // Italian
  templateId: string;
  answerCount: number; // pool size (no pool contents!)
}

export interface DailyDto {
  date: string; // UTC yyyy-MM-dd
  dayNumber: number; // days since 2026-01-01 UTC
  summitMeters: number; // 12000
  tiers: TierInfo[];
  questions: QuestionDto[]; // exactly 7
}

export interface AnswerEntity {
  id: string;
  name: string;
  tier: number; // 1..7
}

export interface GuessResponse {
  correct: boolean;
  entity?: AnswerEntity; // present when correct
  meters?: number; // present when correct
  suggestion?: { name: string }; // did-you-mean when close miss
}

export interface AnswerDetail extends AnswerEntity {
  meters: number;
  blurb: string; // English
  blurbIt: string; // Italian
}

export interface AnswersResponse {
  date: string;
  questions: {
    index: number;
    prompt: string;
    promptIt: string;
    answers: AnswerDetail[]; // sorted tier asc, then name
  }[];
}

/* ---- Fixed game constants (see docs/PROJECT.md) ---- */

export const TIER_NAMES = [
  'Urchin',
  'Sinner',
  'Trooper',
  'Guardian',
  'Walker',
  'MidBoss',
  'Patron',
] as const;

export const TIER_METERS = [100, 250, 500, 850, 1300, 2100, 3000] as const;

export const SUMMIT_METERS = 12000;
export const MAX_METERS = 21000;

/** Tier → color ramp, shared by UI and 3D scene (gray → moss → teal → gold). */
export const TIER_COLORS = [
  '#6f7d85', // 1 Urchin
  '#7f9e6f', // 2 Sinner
  '#4fae9d', // 3 Trooper
  '#3fd0a4', // 4 Guardian
  '#6cc3e8', // 5 Walker
  '#f0a63f', // 6 MidBoss
  '#ffd27a', // 7 Patron
] as const;

/** Contract for the 3D scene (implemented by scene/scene-director.ts). */
export interface SceneDirector {
  /** Attach the canvas to a container element. Idempotent-safe. */
  mount(container: HTMLElement): void;
  /** Climb progress 0..1 (altitude / MAX_METERS or / summit for effects). */
  setProgress(ratio: number): void;
  /** Fire a summit-reached celebration burst. */
  celebrate(): void;
  /** Perf profile: 'low' for mobile / reduced motion. */
  setQuality(q: 'low' | 'high'): void;
  /** Full cleanup — no leaks. */
  dispose(): void;
}
