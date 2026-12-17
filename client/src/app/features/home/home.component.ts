import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { LanguageService } from '../../core/services/language.service';
import { DailyDto, TIER_COLORS, TIER_METERS, TIER_NAMES, SUMMIT_METERS } from '../../core/models/api.models';
import { todayUtc } from '../../core/util/uptime';

const EPOCH_DATE = '2026-01-01';

function dayNumberBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = to.split('-').map(Number) as [number, number, number];
  return Math.round(
    (Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000,
  );
}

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

  readonly tiers = TIER_NAMES.map((name, i) => ({
    name,
    meters: TIER_METERS[i],
    color: TIER_COLORS[i],
    level: i + 1,
  }));

  readonly summit = SUMMIT_METERS;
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
        // Offline fallback: compute from the epoch date locally.
        this.dayNumber.set(Math.max(1, dayNumberBetween(EPOCH_DATE, this.today)));
      },
    );
  }
}
