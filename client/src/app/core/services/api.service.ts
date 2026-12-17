/** API client for the Soulspire backend (docs/api-contract.md). */
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AnswersResponse,
  DailyDto,
  GuessResponse,
} from '../models/api.models';

export interface ApiError {
  status: number;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl.replace(/\/+$/, '');

  /** GET /api/daily?date={yyyy-MM-dd} (date omitted → today UTC). */
  getDaily(date?: string): Promise<DailyDto> {
    const url = `${this.base}/api/daily`;
    return firstValueFrom(
      this.http.get<DailyDto>(url, date ? { params: { date } } : {}),
    );
  }

  /** POST /api/guess — validate one free-text guess. */
  guess(date: string, index: number, guess: string): Promise<GuessResponse> {
    return firstValueFrom(
      this.http.post<GuessResponse>(`${this.base}/api/guess`, {
        date,
        index,
        guess,
      }),
    );
  }

  /** GET /api/daily/{date}/answers — full answer review for a date. */
  getAnswers(date: string): Promise<AnswersResponse> {
    return firstValueFrom(
      this.http.get<AnswersResponse>(
        `${this.base}/api/daily/${encodeURIComponent(date)}/answers`,
      ),
    );
  }

  /**
   * POST /api/stats/complete — anonymous aggregate, fire-and-forget.
   * Never awaited by gameplay code; failures are swallowed.
   */
  reportComplete(
    date: string,
    altitude: number,
    entries: { index: number; entityId?: string; tier?: number }[],
  ): void {
    this.http
      .post(`${this.base}/api/stats/complete`, { date, altitude, entries })
      .subscribe({ error: () => undefined });
  }
}

/** Maps any thrown HTTP error to a friendly UI string key / text. */
export function describeApiError(err: unknown): ApiError {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 429) {
      return { status: 429, message: 'Slow down — too many requests. Take a breath and try again.' };
    }
    if (err.status === 0) {
      return { status: 0, message: 'Cannot reach the mountain. Check your connection and try again.' };
    }
    if (err.status === 404) {
      return { status: 404, message: 'No climb found for this date.' };
    }
    if (err.status >= 500) {
      return { status: err.status, message: 'The mountain is shaking — server error. Try again soon.' };
    }
    const serverMsg =
      typeof (err.error as { error?: unknown } | null)?.error === 'string'
        ? (err.error as { error: string }).error
        : null;
    return {
      status: err.status,
      message: serverMsg ?? 'Something went wrong. Please try again.',
    };
  }
  return { status: 0, message: 'Something went wrong. Please try again.' };
}
