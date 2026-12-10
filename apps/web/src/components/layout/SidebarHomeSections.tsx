import { usePathname } from 'next/navigation';
import { useHomeNavSections } from '@/hooks/useHomeNavSections';
import { homePath } from '@/utils/paths';
import SidebarNavItem from '@/components/layout/SidebarNavItem';
import SidebarHomeNav from '@/components/layout/SidebarHomeNav';

// The home page's Home with the places under it that cover every project: the inboxes,
// and what an edition adds. The boards follow the favorites in a group of their own
// (SidebarHomeBoards).
export default function SidebarHomeSections() {
  const pathname = usePathname();
  const { sections } = useHomeNavSections();

  return (
    <SidebarHomeNav>
      {sections
        .filter((section) => section.slug !== 'boards')
        .map(({ slug, label, icon, badge }) => {
          const href = `${homePath}/${slug}`;
          return (
            <SidebarNavItem
              key={slug}
              href={href}
              icon={icon}
              label={label}
              active={pathname === href}
              disabled={false}
              badge={badge}
            />
          );
        })}
    </SidebarHomeNav>
  );
}
