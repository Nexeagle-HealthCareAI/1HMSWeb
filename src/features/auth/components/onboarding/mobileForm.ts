import { useEffect, useRef, type FocusEvent } from 'react';

/** 16 px below 1024 px (the shared Input drops to 14 px from 768 px). On phones, scrolling to a field leaves room for the fixed button. */
export const FIELD_CLASS = 'h-12 md:text-base lg:text-sm max-md:scroll-mb-28';

/** Phones: the step's main button stays at the bottom of the screen. */
export const MAIN_ACTION_CLASS =
  'max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-20 max-md:border-t max-md:border-border max-md:bg-white max-md:px-4 max-md:pt-3 max-md:pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:max-md:bg-slate-950';

/** Scrolls only as far as needed, so a field already in clear view does not move. */
const keepInView = (element: Element | null) => {
  if (element instanceof HTMLInputElement) element.scrollIntoView?.({ block: 'nearest' });
};

/**
 * Spread on a step's form: the focused field stays above the fixed button. The phone keyboard opens after the field takes focus and
 * shrinks the screen, so the field is checked again then.
 */
export const useFieldsInView = () => {
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const onResize = () => {
      if (ref.current?.contains(document.activeElement)) keepInView(document.activeElement);
    };
    const targets = [window, window.visualViewport];
    targets.forEach(target => target?.addEventListener('resize', onResize));
    return () => targets.forEach(target => target?.removeEventListener('resize', onResize));
  }, []);

  return { ref, onFocus: (event: FocusEvent) => keepInView(event.target) };
};
