import { useEffect } from 'react';

/**
 * The 1HR Suite's plain look: blue buttons and focus rings (#0f5fb8) and a light grey highlight in
 * pickers, instead of the app's indigo and green. Dialogs and pickers open outside the page, so the
 * colours are set on the document while an HR page is open and put back when it closes.
 */
const HR_VARS: Record<string, string> = {
  '--primary': '212 85% 39%',
  '--primary-foreground': '0 0% 100%',
  '--ring': '212 85% 39%',
  '--accent': '214 32% 91%',
  '--accent-foreground': '222 47% 11%',
};

export function useHrLook() {
  useEffect(() => {
    const root = document.documentElement;
    const before = Object.keys(HR_VARS).map(k => [k, root.style.getPropertyValue(k)] as const);
    Object.entries(HR_VARS).forEach(([k, v]) => root.style.setProperty(k, v));
    return () => before.forEach(([k, v]) => (v ? root.style.setProperty(k, v) : root.style.removeProperty(k)));
  }, []);
}
