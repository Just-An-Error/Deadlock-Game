import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../core/services/language.service';
import { TIER_COLORS, TIER_METERS, TIER_NAMES } from '../../core/models/api.models';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'] as const;

@Component({
  selector: 'app-about',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './about.component.html',
  styleUrl: './about.component.scss',
})
export class AboutComponent {
  readonly i18n = inject(LanguageService);

  readonly tiers = TIER_NAMES.map((name, i) => ({
    level: i + 1,
    name,
    meters: TIER_METERS[i],
    color: TIER_COLORS[i],
    roman: ROMAN[i],
  }));

  protected t(key: string): string {
    return this.i18n.t(key);
  }
}
