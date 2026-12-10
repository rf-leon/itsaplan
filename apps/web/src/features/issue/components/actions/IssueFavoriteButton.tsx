import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useFavoriteIssuesQuery, useSetIssueFavorite } from '@/services/issues.service';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

// Stars the issue for the signed-in user, which lists it in the sidebar's Starred
// group. The state is read from that list, so the button and the sidebar agree.
export default function IssueFavoriteButton({
  projectKey,
  issueId,
  size,
}: {
  projectKey: string;
  issueId: number;
  size: 'icon-xs' | 'icon-sm';
}) {
  const t = useTranslations('issue.actionsBar');
  const favorites = useFavoriteIssuesQuery(projectKey);
  const setFavorite = useSetIssueFavorite(projectKey);
  const favorite = favorites.data?.some((i) => i.id === issueId) ?? false;
  const label = favorite ? t('unstar') : t('star');

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size={size}
          className={cn(
            'text-muted-foreground hover:text-foreground',
            favorite &&
              'text-amber-500 hover:text-amber-600 dark:text-amber-400 dark:hover:text-amber-300',
          )}
          aria-label={label}
          aria-pressed={favorite}
          disabled={!favorites.data || setFavorite.isPending}
          onClick={() => setFavorite.mutate({ id: issueId, favorite: !favorite })}
        >
          <Star className={cn('size-4', favorite && 'fill-current')} />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
