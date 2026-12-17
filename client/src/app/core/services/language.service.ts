/** Language preference: 'en' | 'it', persisted only with consent. */
import { Injectable, computed, inject, signal } from '@angular/core';
import { Lang, translate } from '../i18n/translations';
import { StorageService } from './storage.service';

const DEFAULT_LANG: Lang = 'en';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly storage = inject(StorageService);

  /** Current language signal. Restored from storage if consent was given. */
  readonly lang = signal<Lang>(this.restore());

  /** Convenience for templates. */
  readonly isEn = computed(() => this.lang() === 'en');

  /** Translate a UI key in the current language. `t('nav.play')` */
  t(key: string, params?: Record<string, string | number>): string {
    return translate(this.lang(), key, params);
  }

  /** Switch language (persisted only when consent allows). */
  setLang(lang: Lang): void {
    this.lang.set(lang);
    this.storage.write('lang', lang);
  }

  /** Toggle EN ↔ IT. */
  toggle(): void {
    this.setLang(this.lang() === 'en' ? 'it' : 'en');
  }

  private restore(): Lang {
    const stored = this.storage.read<Lang>('lang');
    return stored === 'en' || stored === 'it' ? stored : DEFAULT_LANG;
  }
}
