import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { IssueRef } from '@/lib/api/endpoints/issues';
import type { ProjectDetail } from '@/lib/api/endpoints/projects';
import StateIcon from '@/components/common/StateIcon';
import { issuePath } from '@/utils/paths';

// "Subtask of ◉ <parent title>" above the title of a subtask, the way ClickUp names the
// parent: its state icon and title, linked to it. The breadcrumb keeps the
// identifiers of every level above.
export default function IssueParentLine({
  project,
  parent,
}: {
  project: ProjectDetail;
  parent: IssueRef | null;
}) {
  const t = useTranslations('issue.clickup');
  if (!parent) return null;
  const column = project.columns.find((c) => c.id === parent.columnId);

  // The parent is a tag in the message, so each language puts it where its grammar does.
  return (
    <div className="mb-1 flex min-w-0 items-center gap-1 text-sm whitespace-nowrap text-muted-foreground">
      {t.rich('subtaskOf', {
        parent: () => (
          <Link
            href={issuePath(project.project.ref, parent.sequenceNumber)}
            title={parent.identifier}
            className="flex min-w-0 items-center gap-1.5 rounded px-1 py-0.5 hover:bg-accent hover:text-foreground"
          >
            {column && (
              <StateIcon stateType={column.stateType} color={column.color} className="shrink-0" />
            )}
            <span dir="auto" className="truncate">
              {parent.title}
            </span>
          </Link>
        ),
      })}
    </div>
  );
}
