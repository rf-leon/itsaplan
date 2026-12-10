import { db, issue, issueFavorite } from '@repo/db';
import { and, eq, inArray } from 'drizzle-orm';
import { refsWhere, type IssueRef } from './subtasks';
import { attachIssueSources } from './sources';

// The issues a user starred. Starring is the caller's own and grants nothing, so the
// routes only require reading the issue. A star outlives a lost project access, like
// an initiative favorite: the list of that project is closed to the user, and
// regaining access brings the star back.

// The caller's starred issues in one project, by issue number. Archived issues stay
// listed: they still open, and their star is removed the same way. A moved issue is
// listed under the project it is in now.
export async function listFavoriteIssues(projectId: number, userId: string): Promise<IssueRef[]> {
  const refs = await refsWhere(
    and(
      eq(issue.projectId, projectId),
      inArray(
        issue.id,
        db
          .select({ id: issueFavorite.issueId })
          .from(issueFavorite)
          .where(eq(issueFavorite.userId, userId)),
      ),
    )!,
  );
  await attachIssueSources(refs);
  return refs;
}

export async function addFavoriteIssue(issueId: number, userId: string): Promise<void> {
  await db.insert(issueFavorite).values({ issueId, userId }).onConflictDoNothing();
}

export async function removeFavoriteIssue(issueId: number, userId: string): Promise<void> {
  await db
    .delete(issueFavorite)
    .where(and(eq(issueFavorite.issueId, issueId), eq(issueFavorite.userId, userId)));
}
