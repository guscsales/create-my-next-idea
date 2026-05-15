import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from '@/packages/ui/core-components/tabs';
import { Section, SubSection } from '../_components/section';

function CountPill({
  tone,
  children
}: {
  tone: 'neutral' | 'warning';
  children: React.ReactNode;
}) {
  const bg =
    tone === 'warning'
      ? 'bg-badge-pill-warning-bg'
      : 'bg-badge-pill-neutral-bg';
  const fg =
    tone === 'warning' ? 'text-tabs-count-warning-fg' : 'text-tabs-trigger-fg';
  return (
    <span
      className={`inline-flex rounded-full px-[0.3125rem] font-mono text-[0.625rem]/3 font-medium ${bg} ${fg}`}
    >
      {children}
    </span>
  );
}

function DemoPanel({
  eyebrow,
  title,
  body,
  meta
}: {
  eyebrow: string;
  title: string;
  body: string;
  meta?: { label: string; value: string }[];
}) {
  return (
    <div className="mt-4 rounded-[0.625rem] border border-border bg-card p-5 max-w-xl">
      <div className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground mb-2">
        {eyebrow}
      </div>
      <h4 className="font-heading text-lg tracking-tight text-foreground mb-1.5">
        {title}
      </h4>
      <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
      {meta && meta.length > 0 && (
        <dl className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-border">
          {meta.map((m) => (
            <div key={m.label} className="flex flex-col gap-0.5">
              <dt className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
                {m.label}
              </dt>
              <dd className="text-[13px] text-foreground">{m.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

export function A10Tabs() {
  return (
    <Section
      artboard="A10"
      tier="Primitives"
      title="Tabs"
      description="tabs.tsx · default · line · with-badge"
    >
      <SubSection
        label="Default"
        caption="Pill-style tabs · active surface + drop shadow"
      >
        <Tabs defaultValue="overview" data-a10-cell="default">
          <TabsList>
            <TabsTrigger
              value="overview"
              data-a10-cell="default/overview-active"
            >
              Overview
            </TabsTrigger>
            <TabsTrigger
              value="members"
              data-a10-cell="default/members-with-badge"
            >
              Members
              <CountPill tone="neutral">12</CountPill>
            </TabsTrigger>
            <TabsTrigger value="billing" data-a10-cell="default/billing">
              Billing
            </TabsTrigger>
            <TabsTrigger value="audit" data-a10-cell="default/audit">
              Audit
            </TabsTrigger>
          </TabsList>
          <TabsContent value="overview">
            <DemoPanel
              eyebrow="Workspace"
              title="Create My Next Idea · acme-co"
              body="Snapshot of usage and content velocity across every Create My Next Idea surface. Updated every five minutes from production telemetry."
              meta={[
                { label: 'Posts this month', value: '24' },
                { label: 'Avg. read time', value: '4m 12s' },
                { label: 'Topical authority', value: '78 / 100' },
                { label: 'Owner', value: 'gus@acme.co' }
              ]}
            />
          </TabsContent>
          <TabsContent value="members">
            <DemoPanel
              eyebrow="Members · 12"
              title="Roles & seats"
              body="Twelve seats across writer, editor, and admin roles. Two pending invites awaiting activation."
              meta={[
                { label: 'Admins', value: '3' },
                { label: 'Editors', value: '5' },
                { label: 'Writers', value: '4' },
                { label: 'Pending', value: '2' }
              ]}
            />
          </TabsContent>
          <TabsContent value="billing">
            <DemoPanel
              eyebrow="Billing"
              title="Solo plan · USD"
              body="Renews on the 14th of each month. Card ending in 4242. Geo-priced via Stripe currency_options at checkout."
              meta={[
                { label: 'Plan', value: 'Solo · monthly' },
                { label: 'Next charge', value: '$29.00 on May 14' }
              ]}
            />
          </TabsContent>
          <TabsContent value="audit">
            <DemoPanel
              eyebrow="Audit log"
              title="Last 24 hours"
              body="Mutations on org metadata, member roles, content publish/unpublish, and credential rotations are recorded with actor, IP, and diff."
              meta={[
                { label: 'Events', value: '37' },
                { label: 'Distinct actors', value: '4' }
              ]}
            />
          </TabsContent>
        </Tabs>
      </SubSection>

      <SubSection
        label="Line"
        caption="Underline-style tabs flush with hairline border · with-badge + coming-soon"
      >
        <Tabs defaultValue="profile" data-a10-cell="line">
          <TabsList variant="line">
            <TabsTrigger value="profile" data-a10-cell="line/profile-active">
              Profile
            </TabsTrigger>
            <TabsTrigger
              value="notifications"
              data-a10-cell="line/notifications-with-badge"
            >
              Notifications
              <CountPill tone="warning">3</CountPill>
            </TabsTrigger>
            <TabsTrigger value="integrations" data-a10-cell="line/integrations">
              Integrations
            </TabsTrigger>
            <TabsTrigger
              value="sandbox"
              disabled
              data-a10-cell="line/sandbox-coming-soon"
            >
              Sandbox
              <span className="font-mono text-[0.625rem]/3 font-medium text-tabs-coming-soon-fg">
                soon
              </span>
            </TabsTrigger>
          </TabsList>
          <TabsContent value="profile">
            <DemoPanel
              eyebrow="Account"
              title="Personal details"
              body="Name, locale, time zone, and avatar shown across the workspace. Locale drives date formatting and email language."
              meta={[
                { label: 'Locale', value: 'en-US' },
                { label: 'Time zone', value: 'America/Sao_Paulo' }
              ]}
            />
          </TabsContent>
          <TabsContent value="notifications">
            <DemoPanel
              eyebrow="3 unread"
              title="Notification preferences"
              body="Three pending alerts. Choose what triggers an email vs. in-app banner. Digest delivery times respect your account locale."
              meta={[
                { label: 'Email', value: 'Daily digest · 8 AM' },
                { label: 'In-app', value: 'Real-time' }
              ]}
            />
          </TabsContent>
          <TabsContent value="integrations">
            <DemoPanel
              eyebrow="Integrations"
              title="Connected services"
              body="Public keys (GA, Meta Pixel, GTM) flow to client websites. Secret keys stay server-side and never appear in API responses."
              meta={[
                { label: 'Connected', value: '4' },
                { label: 'Last sync', value: '6 minutes ago' }
              ]}
            />
          </TabsContent>
          <TabsContent value="sandbox" />
        </Tabs>
      </SubSection>
    </Section>
  );
}
