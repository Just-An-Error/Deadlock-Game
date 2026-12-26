import {
  AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, OnDestroy,
  computed, effect, input, signal, viewChild,
} from '@angular/core';
import { SUMMIT_METERS } from '../../core/models/api.models';

interface Mote {
  x: number;
  y: number;
  depth: number;
  phase: number;
}

@Component({
  selector: 'app-ascent-backdrop',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="world-art" [style.transform]="cameraTransform()" aria-hidden="true"></div>
    <div class="world-city" [style.opacity]="cityBlend()" [style.transform]="cameraTransform()" aria-hidden="true"></div>
    <div class="world-light" [style.opacity]="zoneLight()" aria-hidden="true"></div>
    <canvas #canvas class="weather" aria-hidden="true"></canvas>
    <div class="world-shade" aria-hidden="true"></div>
    <div class="surge" [class.active]="surging()" aria-hidden="true"></div>
  `,
  styles: `
    :host {
      position: fixed;
      inset: 0;
      z-index: 0;
      display: block;
      overflow: hidden;
      pointer-events: none;
      background: #10191c;
    }
    .world-art, .world-city, .world-light, .weather, .world-shade, .surge {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
    .world-art {
      background: url('/assets/terminal-scene.webp') center center / cover no-repeat;
      transform-origin: 50% 48%;
      transition: transform 1.3s cubic-bezier(.16, 1, .3, 1);
      will-change: transform;
    }
    .world-city {
      background: url('/assets/city-key-art.webp') center center / cover no-repeat;
      transform-origin: 65% 48%;
      transition: opacity 1.4s ease, transform 1.3s cubic-bezier(.16, 1, .3, 1);
      will-change: transform, opacity;
    }
    .world-light {
      background: radial-gradient(ellipse at 50% 42%, #50e8cf55, transparent 53%);
      mix-blend-mode: screen;
      transition: opacity 1s ease;
    }
    .world-shade {
      background:
        linear-gradient(0deg, #080e13e8 0%, #080e1390 13%, transparent 36%),
        linear-gradient(180deg, #080e1399, transparent 20%),
        radial-gradient(ellipse at 52% 43%, transparent 45%, #080e1355 100%);
    }
    .surge {
      opacity: 0;
      background: radial-gradient(ellipse at 50% 48%, #9cfce644 0%, transparent 32%, #a8ffe955 36%, transparent 42%, transparent 65%);
      mix-blend-mode: screen;
    }
    .surge.active { animation: pulse 900ms ease-out; }
    @keyframes pulse {
      0% { opacity: 0; transform: scale(.55); }
      16% { opacity: .9; }
      100% { opacity: 0; transform: scale(1.5); }
    }
    @media (prefers-reduced-motion: reduce) {
      .world-art, .world-city, .world-light { transition: none; }
      .surge.active { animation: none; }
    }
  `,
})
export class AscentBackdropComponent implements AfterViewInit, OnDestroy {
  readonly altitude = input<number>(0);
  readonly surgeTrigger = input<number>(0);
  readonly accentColor = input<string | null>(null);
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  private ctx: CanvasRenderingContext2D | null = null;
  private frame = 0;
  private lastTime = 0;
  private burst = 0;
  private lastTrigger = 0;
  private width = 0;
  private height = 0;
  private reduced = false;
  private motes: Mote[] = [];
  protected readonly surging = signal(false);
  private surgeTimer: ReturnType<typeof setTimeout> | null = null;

  protected readonly cameraTransform = computed(() => {
    const ratio = Math.min(1, Math.max(0, this.altitude() / SUMMIT_METERS));
    return `scale(${1.015 + ratio * .11 + Math.min(7, this.surgeTrigger()) * .025})`;
  });
  protected readonly zoneLight = computed(() =>
    Math.min(.8, Math.max(0, this.altitude() / SUMMIT_METERS) * .8),
  );
  protected readonly cityBlend = computed(() =>
    Math.min(1, Math.max(0, (this.altitude() / SUMMIT_METERS - .48) / .26)),
  );

  constructor() {
    effect(() => {
      const trigger = this.surgeTrigger();
      if (trigger < this.lastTrigger) this.lastTrigger = trigger;
      if (trigger <= this.lastTrigger) return;
      this.lastTrigger = trigger;
      this.burst = 1;
      this.surging.set(true);
      if (this.surgeTimer) clearTimeout(this.surgeTimer);
      this.surgeTimer = setTimeout(() => { this.surging.set(false); }, 920);
    });
  }

  ngAfterViewInit(): void {
    this.ctx = this.canvas()?.nativeElement.getContext('2d') ?? null;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.motes = Array.from({ length: 115 }, (_, i) => ({
      x: ((i * 73 + 19) % 997) / 997,
      y: ((i * 137 + 43) % 991) / 991,
      depth: .35 + ((i * 41) % 61) / 100,
      phase: i * 2.399,
    }));
    this.resize();
    window.addEventListener('resize', this.resize);
    if (!this.reduced && this.ctx) this.frame = requestAnimationFrame(this.draw);
  }

  private resize = (): void => {
    const canvas = this.canvas()?.nativeElement;
    if (!canvas || !this.ctx) return;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(this.width * dpr);
    canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  private draw = (time: number): void => {
    const ctx = this.ctx;
    if (!ctx) return;
    const dt = this.lastTime ? Math.min(.04, (time - this.lastTime) / 1000) : 0;
    this.lastTime = time;
    this.burst = Math.max(0, this.burst - dt * 1.4);
    ctx.clearRect(0, 0, this.width, this.height);
    for (let i = 0; i < this.motes.length; i++) {
      const p = this.motes[i];
      if (i < 68) {
        p.y = (p.y - dt * p.depth * .035 + 1) % 1;
        p.x = (p.x + dt * .012) % 1;
        const x = p.x * this.width + Math.sin(time * .0008 + p.phase) * 9;
        const y = p.y * this.height;
        ctx.fillStyle = `rgba(224,195,135,${.12 + p.depth * .2})`;
        ctx.beginPath();
        ctx.arc(x, y, .45 + p.depth * .85, 0, Math.PI * 2);
        ctx.fill();
      } else {
        p.y = (p.y - dt * p.depth * .026 + 1) % 1;
        const x = p.x * this.width + Math.sin(time * .0007 + p.phase) * 12;
        const y = p.y * this.height;
        const alpha = .25 + .22 * Math.sin(time * .0014 + p.phase);
        ctx.fillStyle = `rgba(132,242,205,${alpha})`;
        ctx.beginPath();
        ctx.arc(x, y, p.depth * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (this.burst > 0) {
      const cx = this.width * .5, cy = this.height * .48;
      for (let i = 0; i < 38; i++) {
        const a = i * 2.399;
        const r = (1 - this.burst) * Math.max(this.width, this.height) * (.22 + (i % 7) * .04);
        ctx.strokeStyle = `rgba(177,255,218,${this.burst * .48})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.lineTo(cx + Math.cos(a) * (r + 18 * this.burst), cy + Math.sin(a) * (r + 18 * this.burst));
        ctx.stroke();
      }
    }
    this.frame = requestAnimationFrame(this.draw);
  };

  ngOnDestroy(): void {
    window.removeEventListener('resize', this.resize);
    cancelAnimationFrame(this.frame);
    if (this.surgeTimer) clearTimeout(this.surgeTimer);
    this.ctx = null;
  }
}
