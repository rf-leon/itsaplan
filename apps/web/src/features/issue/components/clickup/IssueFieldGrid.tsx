import { Fragment, type ReactNode } from 'react';
import {
  ArrowRight,
  Bot,
  Calendar as CalendarIcon,
  ChevronRight,
  ChevronsDownUp,
  CircleDot,
  Clock,
  Eye,
  Flag,
  Hash,
  RefreshCw,
  Tag,
  Target,
  Timer,
  User,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { IssueDetail, IssuePatch } from '@/lib/api/endpoints/issues';
import DatePill from '@/components/common/fields/DatePill';
import { parseDate } from '@/utils/dates';
import { BARE_PILLS } from '@/utils/barePills';
import { cn } from '@/lib/utils';
import type { IssuePropertyRowSpec } from '../../hooks/useIssuePropertyRows';

// One labelled field of the grid: icon and name on the left, the editor on the right.
export interface FieldRow {
  key: string | number;
  label: string;
  icon: ReactNode;
  node: ReactNode;
  // A markdown custom field: its editor takes the full width under its name.
  block?: boolean;
  // Holds nothing, so "Collapse empty fields" leaves it out.
  empty?: boolean;
}

// ClickUp's order: Status, Assignees, Dates, Priority, Sprint points, Track time, Tags.
// Plan's own fields go where ClickUp would put the nearest one: the delegate after the
// assignee, the time estimate before the logged time, cycle and initiative at the end.
// The watchers are listed only while the activity column, which shows them, is not.
const ORDER = [
  'state',
  'assignee',
  'delegate',
  'dates',
  'priority',
  'estimatePoints',
  'estimateTime',
  'timeTracking',
  'labels',
  'cycle',
  'initiative',
  'watching',
] as const;

const ICONS: Record<(typeof ORDER)[number], ReactNode> = {
  state: <CircleDot />,
  assignee: <User />,
  delegate: <Bot />,
  dates: <CalendarIcon />,
  priority: <Flag />,
  estimatePoints: <Hash />,
  estimateTime: <Clock />,
  timeTracking: <Timer />,
  labels: <Tag />,
  cycle: <RefreshCw />,
  initiative: <Target />,
  watching: <Eye />,
};

// ClickUp's names where it has the same field; the others keep Plan's.
const CLICKUP_LABELS = {
  state: 'status',
  estimatePoints: 'sprintPoints',
  timeTracking: 'trackTime',
  labels: 'tags',
} as const;

// The issue's built-in fields as ClickUp lays them out under the title. Every editor is
// the one the Properties use (useIssuePropertyRows); only the two dates share one row,
// "Start → Due", as in ClickUp.
export default function IssueFieldGrid({
  rows,
  issue,
  onPatch,
  readOnly,
  withWatching,
  showEmpty,
  onToggleEmpty,
}: {
  rows: IssuePropertyRowSpec[];
  issue: IssueDetail;
  onPatch: (fields: IssuePatch) => void;
  readOnly?: boolean;
  withWatching: boolean;
  showEmpty: boolean;
  onToggleEmpty: () => void;
}) {
  const t = useTranslations('issue.clickup');
  const byKey = new Map(rows.map((row) => [row.key, row]));

  const fields: FieldRow[] = [];
  for (const key of ORDER) {
    const label =
      key in CLICKUP_LABELS ? t(CLICKUP_LABELS[key as keyof typeof CLICKUP_LABELS]) : null;
    if (key === 'dates') {
      fields.push({
        key,
        label: t('dates'),
        icon: ICONS.dates,
        node: <DatesValue issue={issue} onPatch={onPatch} readOnly={readOnly} />,
      });
      continue;
    }
    if (key === 'watching' && !withWatching) continue;
    const row = byKey.get(key);
    if (!row) continue;
    fields.push({
      key,
      label: label ?? row.label,
      icon: ICONS[key],
      node: row.node,
      empty: isEmpty(key, row, issue),
    });
  }

  return (
    <div className="mt-4">
      <FieldRows rows={showEmpty ? fields : fields.filter((field) => !field.empty)} />
      <EmptyFieldsToggle fields={fields} showEmpty={showEmpty} onToggle={onToggleEmpty} />
    </div>
  );
}

// Status, assignee, dates and the logged time always show, as Status, Assignees, Dates
// and Track time do in ClickUp; the rest can be left out while empty.
function isEmpty(key: string, row: IssuePropertyRowSpec, issue: IssueDetail): boolean {
  switch (key) {
    case 'priority':
      return issue.priority == null;
    case 'delegate':
      return issue.delegateUserId == null;
    case 'labels':
      return issue.labelIds.length === 0;
    case 'estimatePoints':
    case 'estimateTime':
    case 'cycle':
    case 'initiative':
      return row.filled === false;
    default:
      return false;
  }
}

function DatesValue({
  issue,
  onPatch,
  readOnly,
}: {
  issue: IssueDetail;
  onPatch: (fields: IssuePatch) => void;
  readOnly?: boolean;
}) {
  const t = useTranslations('workItems.columns');
  // As in the Properties: the start no later than the due date, and the other way round.
  const latestStart = parseDate(issue.dueDate);
  const earliestDue = parseDate(issue.startDate);

  return (
    <div className="flex min-w-0 items-center gap-0.5">
      <DatePill
        value={issue.startDate}
        placeholder={t('startDate')}
        onChange={(v) => onPatch({ startDate: v })}
        readOnly={readOnly}
        disabled={latestStart ? { after: latestStart } : undefined}
      />
      <ArrowRight className="size-3.5 shrink-0 text-muted-foreground rtl:rotate-180" />
      <DatePill
        value={issue.dueDate}
        placeholder={t('dueDate')}
        onChange={(v) => onPatch({ dueDate: v })}
        readOnly={readOnly}
        disabled={earliestDue ? { before: earliestDue } : undefined}
      />
    </div>
  );
}

// Name and value side by side, in one column (with narrower names on a phone), and in two
// filled row by row once the content is wide, as ClickUp does when the activity column is
// closed. The values drop their pill frame, so they read as values beside their names.
export function FieldRows({ rows }: { rows: FieldRow[] }) {
  if (rows.length === 0) return null;
  return (
    <div className={cn('@container', BARE_PILLS)}>
      <div className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-start gap-x-3 gap-y-0.5 @max-sm:grid-cols-[7rem_minmax(0,1fr)] @4xl:grid-cols-[8.5rem_minmax(0,1fr)_8.5rem_minmax(0,1fr)]">
        {rows.map((row) =>
          // A long text field brings its own heading (IssueCustomFieldBody), as in the
          // Properties.
          row.block ? (
            <div key={row.key} className="col-span-full py-1">
              {row.node}
            </div>
          ) : (
            <Fragment key={row.key}>
              <FieldLabel row={row} />
              <div className="flex min-h-8 min-w-0 items-center">{row.node}</div>
            </Fragment>
          ),
        )}
      </div>
    </div>
  );
}

function FieldLabel({ row }: { row: FieldRow }) {
  return (
    <div className="flex h-8 min-w-0 items-center gap-2 text-sm text-muted-foreground [&>svg]:size-4 [&>svg]:shrink-0">
      {row.icon}
      <span className="truncate" title={row.label}>
        {row.label}
      </span>
    </div>
  );
}

// Under the fields: "Collapse empty fields" while empty ones show, and once they are
// left out a "More" row with their icons that brings them back. One setting for the
// grid and the Fields section, remembered in the browser.
export function EmptyFieldsToggle({
  fields,
  showEmpty,
  onToggle,
}: {
  fields: FieldRow[];
  showEmpty: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations('issue.clickup');
  const tCommon = useTranslations('common');
  const empty = fields.filter((field) => field.empty);
  if (empty.length === 0) return null;

  if (showEmpty) {
    return (
      <button
        type="button"
        onClick={onToggle}
        className="mt-1 flex h-7 items-center gap-1.5 rounded px-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <ChevronsDownUp className="size-3.5" />
        {t('collapseEmptyFields')}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      className="mt-1 flex h-8 items-center gap-2 rounded px-1 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
    >
      <ChevronRight className="size-4 rtl:rotate-180" />
      {tCommon('more')}
      <span className="ms-1 flex items-center gap-2 [&_svg]:size-3.5">
        {empty.map((field) => (
          <span key={field.key} title={field.label} className="flex">
            {field.icon}
          </span>
        ))}
      </span>
    </button>
  );
}
