import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { LanguageService } from '../../core/services/language.service';
import { DailyDto } from '../../core/models/api.models';
import { diffUtcDays, todayUtc } from '../../core/util/uptime';

const EPOCH_DATE = '2026-01-01';

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent {
  private readonly api = inject(ApiService);
  readonly i18n = inject(LanguageService);

  readonly today = todayUtc();

  readonly dayNumber = signal<number | null>(null);

  protected t(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
  }

  constructor() {
    // Best-effort day number for the hero line; the page works without it.
    this.api.getDaily().then(
      (dto: DailyDto) => this.dayNumber.set(dto.dayNumber),
      () => {
        // Offline fallback: compute from the epoch date locally (matches server DayNumberFor).
        this.dayNumber.set(diffUtcDays(this.today, EPOCH_DATE));
      },
    );
  }
}
