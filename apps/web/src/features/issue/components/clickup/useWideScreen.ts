import { useSyncExternalStore } from 'react';

// Tailwind's xl breakpoint. The side panel widens from the same width (IssueDetail), so
// the two always agree.
const WIDE = '(min-width: 80rem)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

// Whether the window is wide enough for the issue and its activity side by side. Read
// in script rather than CSS, so only one activity feed and one comment box are mounted
// at a time: the column, or the feed under the issue. The server render, and the
// first client render that hydrates it, take the narrow layout.
export function useWideScreen(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
}
