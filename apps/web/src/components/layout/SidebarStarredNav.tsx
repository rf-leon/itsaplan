import { useContext } from 'react';
import Link from 'next/link';
import { CircleDashed, Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ShellCtx } from '@/context/shellContext';
import { usePermissions } from '@/hooks/usePermissions';
import { useLiveRefresh } from '@/hooks/useLiveRefresh';
import { useShellRoute } from '@/hooks/useShellRoute';
import { useFavoriteIssuesQuery } from '@/services/issues.service';
import { qk } from '@/services/queryKeys';
import { issuePath } from '@/utils/paths';
import { revScope } from '@/utils/revScopes';
import StateIcon from '@/components/common/StateIcon';
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import SidebarNavSubmenuMenu from '@/components/layout/SidebarNavSubmenuMenu';

// The issues the user starred in the project, each by its state, identifier and title.
// Renders nothing while there are none.
export default function SidebarStarredNav({
  projectKey,
  projectId,
}: {
  projectKey: string | null;
  projectId: number | null;
}) {
  const t = useTranslations('nav');
  const { can } = usePermissions();
  const canRead = can('work_items', 'read');
  const { routeIssueSeq } = useShellRoute();
  const { state, isMobile } = useSidebar();
  const columns = useContext(ShellCtx)?.project?.columns ?? [];
  const { data: issues } = useFavoriteIssuesQuery(projectKey, canRead);
  // The sidebar shows on every project screen, so it follows the board itself: a
  // teammate renaming, moving or deleting a starred issue shows here without the board open.
  useLiveRefresh({
    scope: projectId == null ? null : revScope.board(projectId),
    targets: [qk.favoriteIssues(projectKey ?? '')],
    enabled: canRead && projectKey != null,
  });

  if (!projectKey || !canRead || !issues?.length) return null;

  // Collapsed to icons the rail has no room for the list, so it becomes one dropdown,
  // as SidebarNavSubmenu does for favorite views and initiatives.
  if (state === 'collapsed' && !isMobile)
    return (
      <SidebarGroup>
        <SidebarMenu>
          <SidebarNavSubmenuMenu
            icon={Star}
            label={t('starred')}
            items={issues.map((issue) => ({
              key: String(issue.id),
              href: issuePath(projectKey, issue.sequenceNumber),
              icon: Star,
              label: `${issue.identifier} ${issue.title}`,
              active: routeIssueSeq === issue.sequenceNumber,
            }))}
          />
        </SidebarMenu>
      </SidebarGroup>
    );

  return (
    <SidebarGroup>
      <SidebarGroupLabel>{t('starred')}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {issues.map((issue) => {
            const column = columns.find((c) => c.id === issue.columnId);
            return (
              <SidebarMenuItem key={issue.id}>
                <SidebarMenuButton asChild isActive={routeIssueSeq === issue.sequenceNumber}>
                  <Link href={issuePath(projectKey, issue.sequenceNumber)}>
                    {column ? (
                      <StateIcon stateType={column.stateType} color={column.color} />
                    ) : (
                      <CircleDashed />
                    )}
                    <span dir="ltr" className="shrink-0 text-muted-foreground tabular-nums">
                      {issue.identifier}
                    </span>
                    <span dir="auto">{issue.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
