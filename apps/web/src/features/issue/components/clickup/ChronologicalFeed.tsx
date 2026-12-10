import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import type { FeedItem } from '@/lib/api/endpoints/activity';
import { Button } from '@/components/ui/button';
import ListSkeleton from '@/components/common/skeleton/ListSkeleton';
import { type FeedSlice, useFeedQuery } from '../../services/comments.service';
import ActivityItemList from '../detail/ActivityItemList';
import { type ComposerContext } from '../detail/CommentComposer';

// How close to the end the reader has to be for the feed to keep following new entries.
const FOLLOW_PX = 48;

// The activity as ClickUp shows it beside a task: oldest at the top, newest at the end
// next to the comment box. It reads the same newest-first pages as the feed under the
// issue (useFeedQuery, 25 entries a page) and turns the order around, so the first page
// is the latest activity; "Show more" at the top loads older entries. A page carries the
// replies of its comments after them, and ActivityItemList hangs each reply under its
// comment wherever it sits in the list.
export default function ChronologicalFeed({
  issueId,
  slice,
  imageByUserId,
  composer,
  emptyText,
  scrollerRef,
  followNewest,
}: {
  issueId: number;
  // Newest first, so the first page is the latest activity.
  slice: FeedSlice;
  imageByUserId: Map<string, string | null>;
  composer: ComposerContext;
  emptyText: string;
  scrollerRef: RefObject<HTMLDivElement | null>;
  // False while a link brings one comment into view: the feed then stays where that
  // puts it instead of jumping to the newest entry.
  followNewest: boolean;
}) {
  const tCommon = useTranslations('common');
  const feedQuery = useFeedQuery(issueId, slice);
  const listRef = useRef<HTMLDivElement>(null);
  const following = useRef(true);

  // The first copy of an entry wins, as in the feed under the issue: an entry can shift
  // between pages when an edit adds new ones at the newest end.
  const byId = new Map<number, FeedItem>();
  for (const item of (feedQuery.data?.pages ?? []).flatMap((p) => p.items)) {
    if (!byId.has(item.id)) byId.set(item.id, item);
  }
  const items = [...byId.values()];
  const present = new Set(items.map((item) => item.id));
  const isReply = (item: FeedItem) => item.replyToId != null && present.has(item.replyToId);
  const ordered = [...items.filter((item) => !isReply(item)).reverse(), ...items.filter(isReply)];
  const newestId = items.find((item) => !isReply(item))?.id ?? null;

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const onScroll = () => {
      following.current =
        scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < FOLLOW_PX;
    };
    scroller.addEventListener('scroll', onScroll, { passive: true });
    return () => scroller.removeEventListener('scroll', onScroll);
  }, [scrollerRef]);

  // Opening the feed shows its end, and so does a new entry there while the reader is at
  // the end. Comment bodies and images render after their rows, so every change in
  // height while following moves to the end again.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller && followNewest && newestId != null && following.current)
      scroller.scrollTop = scroller.scrollHeight;
  }, [newestId, followNewest, scrollerRef]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const list = listRef.current;
    if (!scroller || !list || !followNewest) return;
    const observer = new ResizeObserver(() => {
      if (following.current) scroller.scrollTop = scroller.scrollHeight;
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [scrollerRef, followNewest]);

  let content;
  if (feedQuery.isLoading) content = <ListSkeleton rows={3} rowClassName="h-12" />;
  else if (items.length === 0)
    content = <p className="text-sm text-muted-foreground">{emptyText}</p>;
  else
    content = (
      <>
        {feedQuery.hasNextPage && (
          <Button
            variant="ghost"
            size="sm"
            className="mb-2"
            disabled={feedQuery.isFetchingNextPage}
            onClick={() => void feedQuery.fetchNextPage()}
          >
            {feedQuery.isFetchingNextPage ? tCommon('loading') : tCommon('showMore')}
          </Button>
        )}
        <ActivityItemList items={ordered} imageByUserId={imageByUserId} composer={composer} />
      </>
    );

  return <div ref={listRef}>{content}</div>;
}
