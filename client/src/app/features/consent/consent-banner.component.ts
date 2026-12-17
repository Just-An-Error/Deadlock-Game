import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StorageService } from '../../core/services/storage.service';
import { LanguageService } from '../../core/services/language.service';

/**
 * Consent banner: gates ALL localStorage writes behind an explicit choice.
 * Plain-language notice, equal-prominence accept/decline, no dark patterns.
 */
@Component({
  selector: 'app-consent-banner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './consent-banner.component.html',
  styleUrl: './consent-banner.component.scss',
  host: { '[class.visible]': 'visible()' },
})
export class ConsentBannerComponent {
  private readonly storage = inject(StorageService);
  private readonly i18n = inject(LanguageService);

  /** Shown only while no choice has been recorded. */
  readonly visible = signal(!this.storage.consent$());

  /** Details expander (what gets stored, how to clear). */
  readonly open = signal(false);

  choose(value: 'granted' | 'denied'): void {
    this.storage.setConsent(value);
    this.visible.set(false);
  }

  toggleDetails(): void {
    this.open.set(!this.open());
  }

  t(key: string): string {
    return this.i18n.t(key);
  }
}
