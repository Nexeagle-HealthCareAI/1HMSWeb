import { useCallback, useEffect, useRef } from 'react';

/**
 * Browser Back and Forward for the three sign-up steps (decisions B21 and B29). Used by the new sign-up only.
 *
 * Every screen change adds a browser-history entry that remembers its step and its place in the stack, so the Back and Forward buttons move
 * between the steps instead of leaving the site:
 *   - Back goes one step and keeps what was typed. Leaving the password step clears the password fields (the caller's `onMove`).
 *   - Back from the first step opens the login screen (`onLeave`), the same as "Back to login".
 *   - While something is being saved (`locked`) Back and Forward are ignored: the page stays where it is.
 *   - Forward works only to a step the person may be on (`canEnter`): the number must be verified, and the clinic complete for the last step.
 *     Back to a step that is no longer allowed (the proof of the number has gone) shows the first step instead.
 *   - After success the entry is replaced (`finish`), so Back cannot return into the steps.
 *
 * The steps are the screen numbers Registration.tsx already uses: 1 = you, 3 = clinic, 5 = password.
 */
export type SignupStep = 1 | 3 | 5;

const STEP = 'nxSignupStep';
const POS = 'nxSignupPos';

interface Entry {
  step: SignupStep;
  /** 1 for the first entry this sign-up added, then 2, 3. The login screen's own entry is 0. */
  pos: number;
}

/** The sign-up entry the browser is on, or null when it is not one of ours (the login screen, another page). */
export const readEntry = (): Entry | null => {
  const state = window.history.state as Record<string, unknown> | null;
  const step = state?.[STEP];
  const pos = state?.[POS];
  return (step === 1 || step === 3 || step === 5) && typeof pos === 'number' ? { step, pos } : null;
};

/** Any screen number of the new flow as one of the three steps (the unused numbers 2 and 4 fold into their neighbour). */
export const toSignupStep = (screen: number): SignupStep => (screen >= 5 ? 5 : screen >= 3 ? 3 : 1);

// The router keeps its own position in the same state object, so only our two fields are added or removed.
const stateWith = (entry: Entry | null): Record<string, unknown> => {
  const next = { ...((window.history.state as Record<string, unknown> | null) ?? {}) };
  if (entry === null) {
    delete next[STEP];
    delete next[POS];
  } else {
    next[STEP] = entry.step;
    next[POS] = entry.pos;
  }
  return next;
};

interface Options {
  /** Switched on for the new sign-up only; the earlier flow never touches the history. */
  enabled: boolean;
  /** The screen number now showing. */
  step: number;
  setStep: (step: number) => void;
  /** True while saving or checking something: Back and Forward are ignored. */
  locked: boolean;
  /** May the person be on this step right now? Step 1 is always allowed. */
  canEnter: (step: SignupStep) => boolean;
  /** Runs on every move between steps (also forward by button), for what must be cleared or kept. */
  onMove?: (from: SignupStep, to: SignupStep) => void;
  /** Back was pressed on the first step: show the login screen and forget the entries. */
  onLeave: () => void;
}

export interface StepHistory {
  /** Go forward to a step by button: adds a history entry. */
  goTo: (step: SignupStep) => void;
  /** Go back one step, as the browser's Back button does. */
  back: () => void;
  /** Leave sign-up for the login screen, undoing the entries added here. */
  leave: () => void;
  /** Return to the first step (the proof of the number is gone) and the first entry. */
  resetToFirst: () => void;
  /** Sign-up is done: the current entry stops being a step, so Back cannot return into the steps. */
  finish: () => void;
}

export const useStepHistory = (options: Options): StepHistory => {
  const latest = useRef(options);
  latest.current = options;
  // Where in our stack the browser is. Our own history.go() calls raise a popstate too; that one is skipped.
  const position = useRef(1);
  const ignoreNext = useRef(false);

  const current = (): SignupStep => toSignupStep(latest.current.step);

  const jump = useCallback((delta: number) => {
    if (delta === 0) return;
    ignoreNext.current = true;
    window.history.go(delta);
  }, []);

  // On entering sign-up: make sure the stack holds one entry per step reached, so Back has somewhere to go. After a reload the entries are
  // already there (the browser keeps the state), so nothing is added twice.
  useEffect(() => {
    if (!options.enabled) return;
    const here = toSignupStep(latest.current.step);
    const entry = readEntry();
    if (entry === null) {
      const steps: SignupStep[] = [1, 3, 5];
      const upTo = steps.filter(step => step <= here);
      upTo.forEach((step, index) => window.history.pushState(stateWith({ step, pos: index + 1 }), ''));
      position.current = upTo.length;
    } else {
      position.current = entry.pos;
      if (entry.step !== here) window.history.replaceState(stateWith({ step: here, pos: entry.pos }), '');
    }
    // Runs once when a sign-up screen opens.
  }, [options.enabled]);

  useEffect(() => {
    if (!options.enabled) return;
    const onPop = () => {
      if (ignoreNext.current) {
        ignoreNext.current = false;
        return;
      }
      const { locked, canEnter, setStep, onMove, onLeave } = latest.current;
      const entry = readEntry();

      if (entry === null) {
        // Back went past the first step, to the login screen's own entry.
        if (locked) jump(position.current);
        else onLeave();
        return;
      }
      if (locked) {
        jump(position.current - entry.pos);
        return;
      }
      const from = current();
      let to = entry.step;
      if (!canEnter(to)) {
        if (entry.pos > position.current) {
          // Forward to a step that is not open yet: stay.
          jump(position.current - entry.pos);
          return;
        }
        // Back to a step that is no longer open: the first step is.
        to = 1;
        window.history.replaceState(stateWith({ step: 1, pos: entry.pos }), '');
      }
      position.current = entry.pos;
      if (to !== from) {
        onMove?.(from, to);
        setStep(to);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [options.enabled, jump]);

  const goTo = useCallback((step: SignupStep) => {
    const { enabled, setStep, onMove } = latest.current;
    const from = current();
    if (enabled && step !== from) {
      position.current += 1;
      window.history.pushState(stateWith({ step, pos: position.current }), '');
    }
    onMove?.(from, step);
    setStep(step);
  }, []);

  const leave = useCallback(() => {
    const entries = position.current;
    latest.current.onLeave();
    // Undo the entries this sign-up added; the page already shows the login screen.
    if (latest.current.enabled && entries > 0) window.history.go(-entries);
  }, []);

  const back = useCallback(() => {
    const from = current();
    if (from === 1) {
      leave();
      return;
    }
    const to: SignupStep = from === 5 ? 3 : 1;
    window.history.back();
    // No earlier entry (the browser dropped the history): move by hand so the button never does nothing.
    window.setTimeout(() => {
      if (current() === from) {
        latest.current.onMove?.(from, to);
        latest.current.setStep(to);
      }
    }, 300);
  }, [leave]);

  const resetToFirst = useCallback(() => {
    if (latest.current.enabled && position.current > 1) {
      jump(1 - position.current);
      position.current = 1;
    }
    latest.current.setStep(1);
  }, [jump]);

  const finish = useCallback(() => {
    if (latest.current.enabled) window.history.replaceState(stateWith(null), '');
  }, []);

  return { goTo, back, leave, resetToFirst, finish };
};
