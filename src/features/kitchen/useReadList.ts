import { useEffect, useRef, useState } from 'react';

import { type ReadFood, readTypedList } from './readList';

/** The one request that reads the typed list. Closing the sheet stops it. */
export function useReadList() {
  const [state, setState] = useState<'idle' | 'reading' | 'failed'>('idle');
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  async function read(
    list: Parameters<typeof readTypedList>[0],
    onRead: (foods: ReadFood[]) => void,
  ) {
    const closing = new AbortController();
    request.current = closing;
    setState('reading');

    try {
      const foods = await readTypedList(list, closing.signal);
      if (!closing.signal.aborted) {
        setState('idle');
        onRead(foods);
      }
    } catch (error) {
      if (closing.signal.aborted) {
        return;
      }
      if (__DEV__) {
        console.warn('[add] The list could not be read:', error);
      }
      setState('failed');
    }
  }

  return { state, read, clear: () => setState('idle') };
}
