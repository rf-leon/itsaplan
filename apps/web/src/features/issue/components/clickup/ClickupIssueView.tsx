import { type ReactNode } from 'react';
import type { ProjectDetail } from '@/lib/api/endpoints/projects';
import type { IssueRelations } from '@/lib/api/endpoints/issues';
import { usePersistedOpen } from '@/hooks/usePersistedOpen';
import { useProjectFeatures } from '@/hooks/useProjectFeatures';
import { cn } from '@/lib/utils';
import type { ActivityFeedView } from '../../hooks/useActivityFeedView';
import {
  type IssuePropertyRowsInput,
  useIssuePropertyRows,
} from '../../hooks/useIssuePropertyRows';
import IssueStatusTimeline from '../detail/IssueStatusTimeline';
import IssueActivityColumn from './IssueActivityColumn';
import IssueCustomFieldsSection from './IssueCustomFieldsSection';
import IssueFieldGrid from './IssueFieldGrid';
import IssueParentLine from './IssueParentLine';
import { useWideScreen } from './useWideScreen';

// The issue arranged the way ClickUp arranges a task, for people who come from ClickUp:
// the type, "Subtask of" the parent, the title, the fields under it each beside its
// name, the description, the custom fields, the sections, and the activity. From the xl
// breakpoint the activity is a column beside the issue (ClickUp's comments column);
// below it, and in the inbox, which is a split view already, it follows the issue as in
// itsaplan. The parts come built from IssueDetailContent, so title, description and
// sections stay upstream's; this only places them.
export default function ClickupIssueView({
  host,
  project,
  issue,
  rowsInput,
  heading,
  body,
  actions,
  sections,
  addBar,
  stackedActivity,
  activity,
}: {
  // 'page' is the full-page view, 'panel' the side panel, 'split' the inbox pane.
  host: 'panel' | 'page' | 'split';
  project: ProjectDetail;
  issue: IssueRelations;
  rowsInput: IssuePropertyRowsInput;
  heading: ReactNode;
  body: ReactNode;
  // Left out in the side panel, whose header row carries them.
  actions: ReactNode;
  sections: ReactNode;
  addBar: ReactNode;
  // The activity under the issue, as IssueDetailContent builds it for a single column.
  stackedActivity: ReactNode;
  activity: {
    view: ActivityFeedView;
    canReadAgentRuns: boolean;
    commentId: number | null;
    imageByUserId: Map<string, string | null>;
  };
}) {
  const wide = useWideScreen();
  const beside = wide && host !== 'split';
  const features = useProjectFeatures();
  const emptyFields = usePersistedOpen('issue-empty-fields');
  const rows = useIssuePropertyRows({ ...rowsInput, named: true }).flatMap((group) => group.rows);
  const type = rows.find((row) => row.key === 'type');
  const watching = rows.find((row) => row.key === 'watching');

  const content = (
    <>
      {actions &&
        (host === 'page' ? (
          // Stays in view while the issue scrolls, as upstream's page does below xl.
          <div className="sticky top-0 z-10 -mt-6 mb-1 bg-background/85 pt-6 pb-3 backdrop-blur-md">
            {actions}
          </div>
        ) : (
          <div className="mb-3">{actions}</div>
        ))}
      {type && <div className="mb-2 flex">{type.node}</div>}
      <IssueParentLine project={project} parent={issue.parent} />
      {heading}
      <IssueFieldGrid
        rows={rows.filter((row) => !row.custom)}
        issue={issue}
        onPatch={rowsInput.onPatch}
        readOnly={rowsInput.readOnly}
        withWatching={!beside}
        showEmpty={emptyFields.open}
        onToggleEmpty={emptyFields.toggle}
      />
      {body}
      <IssueCustomFieldsSection
        rows={rows.filter((row) => row.custom)}
        showEmpty={emptyFields.open}
        onToggleEmpty={emptyFields.toggle}
      />
      {sections}
      {addBar}
      {beside
        ? features.issueStats && (
            <div className="mt-8">
              <IssueStatusTimeline
                issueId={issue.id}
                columns={project.columns}
                imageByUserId={activity.imageByUserId}
              />
            </div>
          )
        : stackedActivity}
    </>
  );

  // The wrapper is what the last-comment bubble of the activity sticks inside.
  if (!beside) return <div className={cn(host === 'page' && 'max-w-3xl')}>{content}</div>;

  // Out of flow, so the box fills the host's non-scrolling frame (IssueViewPage, and the
  // side panel from xl) instead of scrolling with it: the issue and the activity each
  // scroll on their own, and the issue's scrollbar sits beside the column.
  return (
    <div className="absolute inset-0 flex">
      <div
        className={cn(
          'min-w-0 flex-1 overflow-y-auto',
          host === 'page' ? 'px-12 py-6' : 'px-8 pt-4 pb-6',
        )}
      >
        <div className="max-w-5xl">{content}</div>
      </div>
      <IssueActivityColumn
        issueId={issue.id}
        projectKey={project.project.ref}
        sequenceNumber={issue.sequenceNumber}
        imageByUserId={activity.imageByUserId}
        view={activity.view}
        canReadAgentRuns={activity.canReadAgentRuns}
        commentId={activity.commentId}
        repositoryIssue={issue.repositoryIssue ?? null}
        watchers={watching?.node}
      />
    </div>
  );
}
