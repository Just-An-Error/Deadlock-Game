import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LanguageService } from '../services/language.service';

@Component({
  selector: 'app-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
})
export class HeaderComponent {
  readonly i18n = inject(LanguageService);

  readonly t = (key: string, params?: Record<string, string | number>) =>
    this.i18n.t(key, params);

  readonly links = [
    { path: '/play', key: 'nav.play' },
    { path: '/history', key: 'nav.history' },
    { path: '/about', key: 'nav.about' },
  ] as const;

  readonly brand = computed(() => this.i18n.t('brand'));
}
