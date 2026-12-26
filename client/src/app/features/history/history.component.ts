import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HistoryService } from '../../core/services/history.service';
import { LanguageService } from '../../core/services/language.service';
import { TIER_COLORS, TIER_NAMES } from '../../core/models/api.models';

@Component({
  selector: 'app-history',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './history.component.html',
  styleUrl: './history.component.scss',
})
export class HistoryComponent {
  readonly history = inject(HistoryService);
  readonly i18n = inject(LanguageService);

  protected t(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
  }

  protected tierColor(tier: number): string {
    if (tier <= 0) return '#3a424c';
    return TIER_COLORS[Math.min(7, Math.max(1, tier)) - 1];
  }

  protected tierShort(tier: number): string {
    if (tier <= 0) return '✕';
    return TIER_NAMES[Math.min(7, Math.max(1, tier)) - 1].slice(0, 2);
  }
}
