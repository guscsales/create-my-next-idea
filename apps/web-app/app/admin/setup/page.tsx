import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@repo/ui/core-components/card';
import { redirect } from 'next/navigation';
import { backendGetJson } from '@/lib/server-api';
import { SetupForm } from './_components/setup-form';

export default async function SetupPage() {
  const setup = await backendGetJson<{ setupRequired: boolean }>(
    '/api/admin/setup'
  );
  const required = setup?.setupRequired ?? false;

  if (!required) {
    redirect('/admin');
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Welcome to Create My Next Idea Foundation</CardTitle>
        <CardDescription>
          Set up your application to get started.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <SetupForm />
      </CardContent>
    </Card>
  );
}
