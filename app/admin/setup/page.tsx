import { redirect } from 'next/navigation';
import { isSetupRequired } from '@/packages/factory/setup/services/setup-service';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/packages/ui/core-components/card';
import { SetupForm } from './_components/setup-form';

export default async function SetupPage() {
  const required = await isSetupRequired();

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
