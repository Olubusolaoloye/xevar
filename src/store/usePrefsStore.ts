import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type Currency = 'USD' | 'EUR' | 'GBP' | 'NGN';

/** Display-only conversion rates against USD. */
export const CURRENCY_RATES: Record<Currency, number> = {
  USD: 1,
  EUR: 0.92,
  GBP: 0.79,
  NGN: 1580,
};

export const CURRENCY_SYMBOL: Record<Currency, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  NGN: '₦',
};

/** What an unrecognised stored currency falls back to. */
export const CURRENCY_FALLBACK: Currency = 'USD';

export function isCurrency(value: unknown): value is Currency {
  // `in` would walk the prototype chain and accept 'toString' or
  // 'constructor', resolving the rate to a function rather than a number.
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(CURRENCY_RATES, value)
  );
}

/**
 * Coerce a stored currency to one this build knows.
 *
 * This matters more than it looks. The rate is read as
 * `CURRENCY_RATES[currency]`, so a value outside the union — an old code, a
 * lowercase `'usd'`, a hand-edited localStorage entry, or a currency a later
 * build removes — resolves to `undefined`, and `usd * undefined` is `NaN`.
 * Every price on the board then renders `$0.00` and every market cap `—`,
 * which reads as "the site has no prices" rather than as a bad setting. The
 * value is persisted per browser, so it survives deploys and follows one
 * visitor around while everyone else sees correct numbers.
 */
export function resolveCurrency(value: unknown): Currency {
  return isCurrency(value) ? value : CURRENCY_FALLBACK;
}

/**
 * Three states, not two. "system" follows the OS and is the default, which is
 * why it stamps nothing on the root and lets the media query decide.
 */
export type ThemeChoice = 'system' | 'light' | 'dark';

interface PrefsState {
  theme: ThemeChoice;
  currency: Currency;
  /** Collapse the desktop navigation rail to icons only. */
  railCollapsed: boolean;
  /** Suppress the live tick flash animation on table rows. */
  reduceFlash: boolean;
  /**
   * Whether this device has dismissed the curated watchlist.
   *
   * Per-device on purpose. The list is meant to greet a first-time visitor,
   * and most of them have no account — tying dismissal to one would mean
   * either showing it forever to signed-out users or asking them to register
   * to make something go away. It is restorable from Settings.
   */
  curatedDismissed: boolean;
  setTheme: (theme: ThemeChoice) => void;
  setCurrency: (currency: Currency) => void;
  toggleRail: () => void;
  setReduceFlash: (value: boolean) => void;
  setCuratedDismissed: (value: boolean) => void;
}

export const usePrefsStore = create<PrefsState>()(
  persist(
    (set) => ({
      theme: 'system',
      currency: 'USD',
      railCollapsed: false,
      reduceFlash: false,
      curatedDismissed: false,
      setTheme: (theme) => set({ theme }),
      setCurrency: (currency) => set({ currency }),
      toggleRail: () => set((state) => ({ railCollapsed: !state.railCollapsed })),
      setReduceFlash: (reduceFlash) => set({ reduceFlash }),
      setCuratedDismissed: (curatedDismissed) => set({ curatedDismissed }),
    }),
    {
      name: 'panscreener.prefs',
      // Rehydration is the only way a value from outside the union reaches
      // the store, so it is the right place to normalise one. Writing the
      // sanitised currency back into state also self-heals the stored entry
      // on the next persist, rather than coercing it on every read forever.
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<PrefsState>;
        return { ...current, ...saved, currency: resolveCurrency(saved.currency) };
      },
    },
  ),
);
