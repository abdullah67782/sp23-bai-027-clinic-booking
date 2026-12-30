import { useRef, useState } from 'react';

// remembers the last list so rows that are new or changed can be highlighted for a moment
export function useFlash() {
  const last = useRef(null);
  const timer = useRef(null);
  const [flashIds, setFlashIds] = useState([]);

  function check(items) {
    const now = new Map(items.map(item => [item.id, JSON.stringify(item)]));
    if (last.current) {
      const changed = items.filter(item => last.current.get(item.id) !== now.get(item.id)).map(item => item.id);
      if (changed.length) {
        setFlashIds(changed);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setFlashIds([]), 2000);
      }
    }
    last.current = now;
  }

  function reset() {
    last.current = null;
  }

  return { flashIds, check, reset };
}
