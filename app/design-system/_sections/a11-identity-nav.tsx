import { AvatarUserName } from '@/packages/ui/core-components/avatar-user-name';
import { BackLink } from '@/packages/ui/core-components/back-link';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator
} from '@/packages/ui/core-components/breadcrumb';
import { Separator } from '@/packages/ui/core-components/separator';
import { Section, SubSection } from '../_components/section';

export function A11IdentityNav() {
  return (
    <Section
      artboard="A11"
      tier="Components · Primitives"
      title="Identity & Nav"
      description="avatar-user-name.tsx · breadcrumb.tsx · back-link.tsx · separator.tsx"
    >
      <SubSection label="avatar-user-name.tsx" caption="36 tile · name + email">
        <AvatarUserName fullName="Gustavo Sales" email="gus@example.com" />
      </SubSection>

      <SubSection
        label="breadcrumb.tsx"
        caption="text · chevron · text · chevron · current"
      >
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#">Workspaces</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="#">Create My Next Idea</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Settings</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </SubSection>

      <SubSection label="back-link.tsx" caption="chevron · medium label">
        <BackLink href="#">Back to dashboard</BackLink>
      </SubSection>

      <SubSection label="separator.tsx" caption="horizontal + vertical">
        <div className="flex items-center h-8 gap-3.5 max-w-[45rem]">
          <Separator className="flex-1 w-auto" />
          <Separator
            orientation="vertical"
            className="data-[orientation=vertical]:h-5"
          />
          <Separator className="flex-1 w-auto" />
        </div>
      </SubSection>
    </Section>
  );
}
