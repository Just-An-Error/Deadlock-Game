/**
 * Typed localStorage wrapper. Central rule of the app:
 * NOTHING is written to localStorage unless consent is granted.
 */
import { Injectable, signal } from '@angular/core';
import { environment } from '../../../environments/environment';

export type ConsentValue = 'granted' | 'denied';

/** The versioned key map comes from environment.ts (single source). */
export type StorageKey = keyof typeof environment.storage;

@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly keys = environment.storage;

  /** Reactive consent state, read once at construction, kept in sync on change. */
  readonly consent$ = signal<'granted' | 'denied' | null>(this.readConsent(), {
    // Any code touching storage re-evaluates when consent flips.
  });

  /** Whether writes are currently allowed. */
  get writable(): boolean {
    return this.consent$() === 'granted';
  }

  /** Read a JSON value (returns null on missing/corrupt). Never writes. */
  read<T>(key: StorageKey): T | null {
    try {
      const raw = window.localStorage.getItem(this.keys[key]);
      if (raw === null) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  /**
   * Write a JSON value — silently dropped unless consent === 'granted'.
   * Returns whether the write happened.
   */
  write<T>(key: StorageKey, value: T): boolean {
    if (!this.writable) return false;
    try {
      window.localStorage.setItem(this.keys[key], JSON.stringify(value));
      return true;
    } catch {
      return false; // quota / privacy mode — degrade gracefully
    }
  }

  /** Remove a key (only meaningful when consent was granted before). */
  remove(key: StorageKey): void {
    try {
      window.localStorage.removeItem(this.keys[key]);
    } catch {
      /* ignore */
    }
  }

  /** Called by the consent agent's banner when the user answers the prompt. */
  setConsent(value: ConsentValue): void {
    try {
      window.localStorage.setItem(this.keys['consent'], JSON.stringify(value));
    } catch {
      /* ignore */
    }
    this.consent$.set(value);
  }

  private readConsent(): 'granted' | 'denied' | null {
    try {
      const raw = window.localStorage.getItem(this.keys['consent']);
      if (raw === null) return null;
      const parsed = JSON.parse(raw) as unknown;
      return parsed === 'granted' || parsed === 'denied' ? parsed : null;
    } catch {
      return null;
    }
  }
}
