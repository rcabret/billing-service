import { useState } from 'react';

export interface Action {
  running: boolean;
  error: string | null;
  /** Run a write; returns whether it succeeded. Ignored while one is already running. */
  run: (write: () => Promise<unknown>) => Promise<boolean>;
}

/** State for a form's submit button: disabled while running, shows the API's error message. */
export function useAction(): Action {
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(write: () => Promise<unknown>): Promise<boolean> {
    if (running) return false;
    setRunning(true);
    setError(null);
    try {
      await write();
      return true;
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : String(caught));
      return false;
    } finally {
      setRunning(false);
    }
  }

  return { running, error, run };
}
