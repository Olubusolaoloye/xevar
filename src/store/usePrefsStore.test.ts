import { describe, expect, it } from 'vitest';
import {
  CURRENCY_FALLBACK,
  CURRENCY_RATES,
  CURRENCY_SYMBOL,
  isCurrency,
  resolveCurrency,
} from './usePrefsStore';
import { formatCompact, formatPrice } from '@/lib/format';

describe('resolveCurrency', () => {
  it('keeps every currency the build actually supports', () => {
    for (const code of Object.keys(CURRENCY_RATES)) {
      expect(resolveCurrency(code)).toBe(code);
    }
  });

  it('falls back for a stored value outside the union', () => {
    // The real shapes this has taken: a lowercase code, a currency a later
    // build dropped, and a hand-edited or corrupted localStorage entry.
    expect(resolveCurrency('usd')).toBe(CURRENCY_FALLBACK);
    expect(resolveCurrency('JPY')).toBe(CURRENCY_FALLBACK);
    expect(resolveCurrency(undefined)).toBe(CURRENCY_FALLBACK);
    expect(resolveCurrency(null)).toBe(CURRENCY_FALLBACK);
    expect(resolveCurrency(42)).toBe(CURRENCY_FALLBACK);
    expect(resolveCurrency({})).toBe(CURRENCY_FALLBACK);
  });

  it('does not treat an inherited property as a currency', () => {
    // `value in CURRENCY_RATES` walks the prototype chain, so without the
    // string check this would accept 'toString' and resolve to a function.
    expect(isCurrency('toString')).toBe(false);
    expect(isCurrency('constructor')).toBe(false);
  });

  it('always resolves to a usable rate and symbol', () => {
    const currency = resolveCurrency('nonsense');
    expect(CURRENCY_RATES[currency]).toBeTypeOf('number');
    expect(Number.isFinite(CURRENCY_RATES[currency])).toBe(true);
    expect(CURRENCY_SYMBOL[currency]).toBeTruthy();
  });
});

describe('the bug this guards', () => {
  it('would otherwise render every price as zero and every cap as a dash', () => {
    // Documents the failure rather than just the fix: an unresolved rate is
    // undefined, `usd * undefined` is NaN, and the formatters turn NaN into
    // "$0.00" and "—". On a board that reads as "the site has no prices".
    const broken = CURRENCY_RATES['usd' as never];
    expect(broken).toBeUndefined();
    expect(formatPrice(0.00000482 * broken, '$')).toBe('$0.00');
    expect(formatCompact(4_100_000 * broken, '$')).toBe('$—');
    // And with the symbol unresolved too, as it is in the real failure, the
    // currency marker disappears from the figure entirely.
    expect(formatCompact(4_100_000 * broken, CURRENCY_SYMBOL['usd' as never])).toBe('—');
  });

  it('renders real figures once the currency is resolved', () => {
    const currency = resolveCurrency('usd');
    const rate = CURRENCY_RATES[currency];
    const symbol = CURRENCY_SYMBOL[currency];
    expect(formatPrice(0.00000482 * rate, symbol)).not.toBe('$0.00');
    expect(formatCompact(4_100_000 * rate, symbol)).toBe('$4.10M');
  });
});
