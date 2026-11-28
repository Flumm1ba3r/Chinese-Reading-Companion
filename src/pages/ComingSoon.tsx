import { PageTitle, EmptyState } from '../components/Status';

/** Placeholder for screens that are built in a later phase. */
export function ComingSoon({ title, description }: { title: string; description: string }) {
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <EmptyState title="Not available yet">{description}</EmptyState>
    </>
  );
}
