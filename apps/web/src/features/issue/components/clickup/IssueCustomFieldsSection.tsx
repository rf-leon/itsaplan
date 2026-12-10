import { useTranslations } from 'next-intl';
import { usePersistedOpen } from '@/hooks/usePersistedOpen';
import type { IssuePropertyRowSpec } from '../../hooks/useIssuePropertyRows';
import IssueSection from '../detail/IssueSection';
import IssueSectionHeading from '../detail/IssueSectionHeading';
import { EmptyFieldsToggle, type FieldRow, FieldRows } from './IssueFieldGrid';

// ClickUp's "Fields" section under the description: the project's custom fields, each
// beside its name, with the editors the Properties use. Every field is listed, as in
// ClickUp; "Collapse empty fields" leaves the empty ones out here too.
export default function IssueCustomFieldsSection({
  rows,
  showEmpty,
  onToggleEmpty,
}: {
  rows: IssuePropertyRowSpec[];
  showEmpty: boolean;
  onToggleEmpty: () => void;
}) {
  const t = useTranslations('issue.clickup');
  const { open, toggle } = usePersistedOpen('issue-custom-fields-open');
  if (rows.length === 0) return null;

  const fields: FieldRow[] = rows.map((row) => ({
    key: row.key,
    label: row.label,
    icon: row.icon,
    node: row.node,
    block: row.kind === 'block',
    empty: row.filled === false,
  }));

  return (
    <IssueSection collapsed={!open}>
      <IssueSectionHeading label={t('fields')} open={open} onToggle={toggle} />
      {open && (
        <>
          <FieldRows rows={showEmpty ? fields : fields.filter((field) => !field.empty)} />
          <EmptyFieldsToggle fields={fields} showEmpty={showEmpty} onToggle={onToggleEmpty} />
        </>
      )}
    </IssueSection>
  );
}
