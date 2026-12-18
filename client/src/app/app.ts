import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HeaderComponent } from './core/layout/header.component';
import { FooterComponent } from './core/layout/footer.component';
import { ConsentBannerComponent } from './features/consent/consent-banner.component';
import { LanguageService } from './core/services/language.service';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, HeaderComponent, FooterComponent, ConsentBannerComponent],
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly lang = inject(LanguageService);

  protected t(key: string, params?: Record<string, string | number>): string {
    return this.lang.t(key, params);
  }
}
