// Fork switch (rf/clickup-task-view): NEXT_PUBLIC_ISSUE_VIEW=upstream shows itsaplan's own
// issue layouts again; anything else, or nothing, the ClickUp-style view.
export const CLICKUP_ISSUE_VIEW = process.env.NEXT_PUBLIC_ISSUE_VIEW !== 'upstream';
