import { redirect } from 'next/navigation';

export default async function AuthPage({
  searchParams
}: {
  searchParams: Promise<{ r?: string }>;
}) {
  const { r } = await searchParams;
  redirect(`/auth/login${r ? `?r=${encodeURIComponent(r)}` : ''}`);
}
