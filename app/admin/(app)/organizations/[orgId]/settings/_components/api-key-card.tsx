'use client';

import { Eye, EyeOff } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/packages/ui/core-components/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/packages/ui/core-components/card';
import { Clipboard } from '@/packages/ui/core-components/clipboard';
import { Input } from '@/packages/ui/core-components/input';

interface ApiKeyCardProps {
  orgId: string;
  initialApiKey: string;
}

export function ApiKeyCard({ orgId, initialApiKey }: ApiKeyCardProps) {
  const apiKey = initialApiKey;
  const [isRevealed, setIsRevealed] = useState(false);

  const envSnippet = `APP_API_KEY=${apiKey}\nAPP_ORG_ID=${orgId}`;
  const maskedApiKey = apiKey ? '•'.repeat(Math.max(apiKey.length, 16)) : '';
  const displayedApiKey = isRevealed ? apiKey : maskedApiKey;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle>API Key</CardTitle>
            <CardDescription>
              Use this key to authenticate external API requests to your
              organization's content.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsRevealed((prev) => !prev)}
            title={isRevealed ? 'Hide' : 'Show'}
            aria-label={isRevealed ? 'Hide API key' : 'Show API key'}
          >
            {isRevealed ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-foreground">
              Create My Next Idea API Key
            </p>
            <Clipboard
              value={apiKey}
              variant="ghost"
              size="sm"
              successMessage="Copied API key"
            />
          </div>
          <Input readOnly value={displayedApiKey} />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-foreground">
              Copy into your <code className="text-xs">.env</code> file
            </p>
            <Clipboard
              value={envSnippet}
              variant="ghost"
              size="sm"
              successMessage="Copied env variables"
            />
          </div>
          <pre className="relative overflow-x-auto rounded-md border border-border bg-muted/40 p-3 font-mono text-xs leading-relaxed text-foreground">
            <code>
              <span className="text-muted-foreground">APP_API_KEY</span>=
              {displayedApiKey}
              {'\n'}
              <span className="text-muted-foreground">APP_ORG_ID</span>=
              {orgId}
            </code>
          </pre>
        </div>

        <p className="text-sm text-muted-foreground">
          To learn how to use your API key in requests,{' '}
          <Link
            href="/docs/getting-started/quickstart"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline-offset-4 hover:underline"
          >
            check our docs
          </Link>
          .
        </p>
      </CardContent>
    </Card>
  );
}
