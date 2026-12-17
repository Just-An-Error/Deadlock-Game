import { Component, DestroyRef, afterNextRender, effect, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HeaderComponent } from './core/layout/header.component';
import { FooterComponent } from './core/layout/footer.component';
import { ConsentBannerComponent } from './features/consent/consent-banner.component';
import { LanguageService } from './core/services/language.service';
import { ProgressService } from './core/services/progress.service';
import { MAX_METERS } from './core/models/api.models';
import { createSceneDirector } from './scene/create-scene-director';
import type { SceneDirector } from './core/models/api.models';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, HeaderComponent, FooterComponent, ConsentBannerComponent],
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  private readonly lang = inject(LanguageService);
  private readonly progress = inject(ProgressService);
  private readonly destroyRef = inject(DestroyRef);

  private scene: SceneDirector | null = null;
  private lastRatio = 0;
  private celebratedForDate: string | null = null;

  constructor() {
    // Browser-only, after first paint: mount the procedural mountain.
    afterNextRender(() => {
      this.mountScene();
    });

    // Altitude drives the scene: the mountain rises as the player climbs.
    effect(() => {
      const altitude = this.progress.altitude();
      const ratio = Math.max(0, Math.min(1, altitude / MAX_METERS));
      if (this.scene && ratio !== this.lastRatio) {
        this.lastRatio = ratio;
        this.scene.setProgress(ratio);
      }
      // Summit celebration fires once per completed run.
      const date = this.progress.today();
      if (this.progress.completed() && this.celebratedForDate !== date) {
        this.celebratedForDate = date;
        this.scene?.celebrate();
      }
      if (!this.progress.completed()) {
        this.celebratedForDate = null;
      }
    });

    this.destroyRef.onDestroy(() => {
      this.scene?.dispose();
      this.scene = null;
    });
  }

  protected t(key: string, params?: Record<string, string | number>): string {
    return this.lang.t(key, params);
  }

  private mountScene(): void {
    const host = document.getElementById('scene-host');
    if (!host) return;

    // Cheap quality heuristic: few cores or small screen → low profile.
    const lowPower =
      (navigator.hardwareConcurrency ?? 8) <= 4 ||
      Math.min(screen.width, screen.height) < 500;

    try {
      this.scene = createSceneDirector();
      this.scene.setQuality(lowPower ? 'low' : 'high');
      this.scene.mount(host);
      this.scene.setProgress(this.lastRatio);
    } catch {
      // WebGL unavailable: the page is fully usable without the backdrop.
      this.scene = null;
    }
  }
}
