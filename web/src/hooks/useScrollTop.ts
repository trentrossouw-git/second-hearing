import { useEffect } from 'react';

/** Back to the top whenever one of these changes. */
export function useScrollTop(...when: unknown[]): void {
  useEffect(() => {
    // In braces because newer browsers return a promise here, which React takes for a clean-up.
    window.scrollTo(0, 0);
  }, when);
}
