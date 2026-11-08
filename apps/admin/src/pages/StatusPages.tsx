import { Link } from 'react-router';
import { PageHeader } from '@/components/ui';
import ui from '@/components/ui.module.scss';

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Page not found" description="This page doesn’t exist in the back office." />
      <Link to="/" className={`${ui.button} ${ui.secondary}`}>
        Back to the start
      </Link>
    </>
  );
}

export function ForbiddenPage() {
  return (
    <>
      <PageHeader title="No access" description="Your role can’t open this page. Ask an admin if you need it for your work." />
      <Link to="/orders" className={`${ui.button} ${ui.secondary}`}>
        Go to orders
      </Link>
    </>
  );
}
