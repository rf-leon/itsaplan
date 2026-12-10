import { type ReactNode, useRef, useState } from 'react';
import { Direction } from 'radix-ui';
import {
  Bot,
  ChevronsLeft,
  ChevronsRight,
  History,
  MessageSquare,
  MessagesSquare,
  Timer,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { LinkedRepositoryIssue } from '@/lib/api/endpoints/git';
import { useSession } from '@/lib/auth-client';
import { usePersistedOpen } from '@/hooks/usePersistedOpen';
import { usePersistedWidth } from '@/hooks/usePersistedWidth';
import ResizeGrip from '@/components/common/ResizeGrip';
import { Button } from '@/components/ui/button';
import { type ActivityFeedView, type ActivityTab } from '../../hooks/useActivityFeedView';
import { useCommentAnchor } from '../../hooks/useCommentAnchor';
import { CommentLinkProvider } from '../../context/commentLink';
import { useFeedCountsQuery } from '../../services/comments.service';
import CommentComposer, { type ComposerContext } from '../detail/CommentComposer';
import IssueAgentRunsPanel from '../detail/IssueAgentRunsPanel';
import ChronologicalFeed from './ChronologicalFeed';

const WIDTH = 420;
const MIN_WIDTH = 320;
const MAX_WIDTH = 640;

const FEED_TABS = [
  { tab: 'all', label: 'feedTabAll', icon: MessagesSquare },
  { tab: 'comments', label: 'feedTabComments', icon: MessageSquare },
  { tab: 'history', label: 'feedTabHistory', icon: History },
  { tab: 'worklog', label: 'feedTabWorklog', icon: Timer },
] as const;

const HEADINGS = {
  all: 'activityHeading',
  comments: 'feedTabComments',
  history: 'feedTabHistory',
  worklog: 'feedTabWorklog',
  agentRuns: 'agentRuns.title',
} as const satisfies Record<ActivityTab, string>;

const EMPTY_TEXT = {
  all: 'noActivity',
  comments: 'noComments',
  history: 'noHistory',
  worklog: 'noWorklog',
} as const;

// The activity beside the issue, as in ClickUp's task view: a rail at its inner edge
// that hides and shows the column and switches what it lists (ClickUp's Comments and
// Activity buttons; here the tabs of the feed under the issue), the column itself with
// the watchers in its header (ClickUp's followers), the feed oldest first, and the
// comment box at the bottom. Hidden, only the rail stays. The column's width is dragged
// at its edge; both are remembered in the browser.
export default function IssueActivityColumn({
  issueId,
  projectKey,
  sequenceNumber,
  imageByUserId,
  view,
  canReadAgentRuns,
  commentId,
  repositoryIssue,
  watchers,
}: {
  issueId: number;
  projectKey: string;
  sequenceNumber: number;
  imageByUserId: Map<string, string | null>;
  view: ActivityFeedView;
  canReadAgentRuns: boolean;
  commentId: number | null;
  repositoryIssue: LinkedRepositoryIssue | null;
  watchers: ReactNode;
}) {
  const t = useTranslations('issue');
  const tColumn = useTranslations('issue.clickup');
  const direction = Direction.useDirection();
  const { open, toggle } = usePersistedOpen('issue-activity-column-open');
  const { width, setWidth } = usePersistedWidth(
    'issue-activity-column-width',
    WIDTH,
    MIN_WIDTH,
    MAX_WIDTH,
  );
  const counts = useFeedCountsQuery(issueId).data;
  const { data: session } = useSession();
  const scrollerRef = useRef<HTMLDivElement>(null);

  // A link to a comment shows the column even where it was hidden, since the comment is
  // what the reader came for; hiding it again then sticks.
  const [dismissedFor, setDismissedFor] = useState<number | null>(null);
  const shown = open || (commentId != null && commentId !== dismissedFor);
  const hide = () => {
    if (open) toggle();
    if (commentId != null) setDismissedFor(commentId);
  };
  const show = () => {
    if (!open) toggle();
  };
  const pick = (tab: ActivityTab) => {
    view.setTab(tab);
    show();
  };

  // The column reads the feed newest first whatever order the feed under the issue is
  // set to, and never grouped, so a link to a comment pages through what it renders.
  const columnView: ActivityFeedView = {
    ...view,
    order: 'desc',
    grouped: false,
    slice: { ...view.slice, order: 'desc' },
  };
  const highlightedId = useCommentAnchor(issueId, columnView, commentId);
  // The first feed shown for a comment link opens where the link puts it; one opened
  // after the comment has landed (another tab) starts at its end again.
  const [anchoredFor, setAnchoredFor] = useState<number | null>(null);
  if (highlightedId != null && highlightedId !== anchoredFor) setAnchoredFor(highlightedId);

  const user = session?.user ?? null;
  const composer: ComposerContext = {
    issueId,
    projectKey,
    userId: user?.id ?? null,
    authorName: user?.name || user?.email || t('comments.you'),
    authorImage: (user as { image?: string | null } | null)?.image ?? null,
    repositoryIssue,
  };
  const count = view.tab === 'agentRuns' ? null : counts?.[view.tab];

  const rail = (
    <div className="flex w-11 shrink-0 flex-col items-center gap-1 border-s py-3">
      <RailButton
        label={tColumn(shown ? 'hideActivity' : 'showActivity')}
        onClick={shown ? hide : show}
      >
        {shown ? (
          <ChevronsRight className="rtl:rotate-180" />
        ) : (
          <ChevronsLeft className="rtl:rotate-180" />
        )}
      </RailButton>
      <div className="my-1 h-px w-5 bg-border" />
      {FEED_TABS.map(({ tab, label, icon: Icon }) => (
        <RailButton
          key={tab}
          label={t(label)}
          active={shown && view.tab === tab}
          onClick={() => pick(tab)}
        >
          <Icon />
        </RailButton>
      ))}
      {canReadAgentRuns && (
        <RailButton
          label={t('agentRuns.title')}
          active={shown && view.tab === 'agentRuns'}
          onClick={() => pick('agentRuns')}
        >
          <Bot />
        </RailButton>
      )}
    </div>
  );

  return (
    <div className="relative flex shrink-0">
      {shown && (
        // The column grows towards the content, so the pointer moving away from the
        // edge it sits on is what widens it.
        <ResizeGrip
          label={tColumn('resizeActivity')}
          className="absolute inset-y-0 start-0 z-10 -ms-1"
          onDrag={(deltaX) => setWidth(width + (direction === 'rtl' ? deltaX : -deltaX))}
          onReset={() => setWidth(WIDTH)}
        />
      )}
      {rail}
      {shown && (
        <section
          aria-label={t('activityHeading')}
          className="flex min-w-0 flex-col border-s"
          style={{ width }}
        >
          <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b px-4">
            <h3 className="flex min-w-0 items-baseline gap-1.5 text-sm font-medium">
              <span className="truncate">{t(HEADINGS[view.tab])}</span>
              {count != null && (
                <span className="text-xs font-normal text-muted-foreground tabular-nums">
                  {count}
                </span>
              )}
            </h3>
            <div className="flex min-w-0 shrink-0 items-center">{watchers}</div>
          </div>
          {/* Named container: a comment's hover actions float over its header in here
              (CommentItem) instead of taking the room its author's name needs. */}
          <div
            ref={scrollerRef}
            className="@container/activity min-h-0 flex-1 overflow-y-auto px-4 py-3"
          >
            {view.ready && (
              <CommentLinkProvider
                projectKey={projectKey}
                sequenceNumber={sequenceNumber}
                highlightedId={highlightedId}
              >
                {view.tab === 'agentRuns' ? (
                  <IssueAgentRunsPanel issueId={issueId} canRead={canReadAgentRuns} />
                ) : (
                  <ChronologicalFeed
                    // A new issue or tab starts at its newest entry.
                    key={`${issueId}:${view.tab}`}
                    issueId={issueId}
                    slice={columnView.slice}
                    imageByUserId={imageByUserId}
                    composer={composer}
                    emptyText={t(EMPTY_TEXT[view.tab])}
                    scrollerRef={scrollerRef}
                    startAtEnd={commentId == null || anchoredFor === commentId}
                  />
                )}
              </CommentLinkProvider>
            )}
          </div>
          {/* Keyed, so a post that ends after the panel moved to another issue cannot
              clear that issue's box. Capped, so a long draft leaves the feed in view. */}
          <div className="max-h-[50%] shrink-0 overflow-y-auto border-t p-3">
            <CommentComposer key={issueId} {...composer} />
          </div>
        </section>
      )}
    </div>
  );
}

function RailButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
      className="size-8 text-muted-foreground aria-pressed:bg-accent aria-pressed:text-foreground"
    >
      {children}
    </Button>
  );
}
