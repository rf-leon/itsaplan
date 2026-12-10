import { useContext } from 'react';
import Link from 'next/link';
import { CircleDashed, Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ShellCtx } from '@/context/shellContext';
import { usePermissions } from '@/hooks/usePermissions';
import { useShellRoute } from '@/hooks/useShellRoute';
import { useFavoriteIssuesQuery } from '@/services/issues.service';
import { issuePath } from '@/utils/paths';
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
export default function SidebarStarredNav({ projectKey }: { projectKey: string | null }) {
  const t = useTranslations('nav');
  const { can } = usePermissions();
  const { routeIssueSeq } = useShellRoute();
  const { state, isMobile } = useSidebar();
  const columns = useContext(ShellCtx)?.project?.columns ?? [];
  const { data: issues } = useFavoriteIssuesQuery(projectKey, can('work_items', 'read'));

  if (!projectKey || !issues?.length) return null;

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
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {issue.identifier}
                    </span>
                    <span>{issue.title}</span>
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
