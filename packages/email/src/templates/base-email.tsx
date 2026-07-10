import {
  Body,
  Column,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Link,
  pixelBasedPreset,
  Row,
  Section,
  Tailwind,
  Text
} from '@react-email/components';
import type * as React from 'react';

const rootBaseUrl = process.env.ROOT_BASE_URL
  ? process.env.ROOT_BASE_URL
  : 'https://www.example.com';

interface BaseEmailProps {
  title: React.ReactNode;
  children?: React.ReactNode;
  preview?: string;
  farewell?: string;
  signature?: string;
}

export function BaseEmail({
  title = '',
  children,
  preview = undefined,
  farewell = 'Best regards,',
  signature = 'Create My Next Idea Team'
}: BaseEmailProps) {
  return (
    <Tailwind
      config={{
        presets: [pixelBasedPreset],
        theme: {
          extend: {
            fontFamily: {
              sans: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, sans-serif'
            },
            colors: {
              primary: {
                DEFAULT: '#232323',
                foreground: '#ffffff'
              },
              background: 'rgb(255, 255, 255)',
              paper: 'rgb(251, 251, 251)',
              border: 'rgb(228, 228, 231)',
              foreground: 'rgb(24, 24, 27)',
              muted: 'rgb(113, 113, 122)'
            }
          }
        }
      }}
    >
      <Html>
        <div
          style={{
            display: 'none',
            overflow: 'hidden',
            lineHeight: '1px',
            opacity: 0,
            maxHeight: 0,
            maxWidth: 0
          }}
        >
          {preview}
          <div
            style={{
              display: 'none',
              opacity: 0,
              overflow: 'hidden',
              height: 0,
              width: 0,
              maxHeight: 0,
              maxWidth: 0,
              fontSize: '1px',
              lineHeight: '1px'
            }}
          >
            &zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
            <wbr />
            &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
            <wbr />
            &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
            <wbr />
            &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
            <wbr />
            &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
            <wbr />
            &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
            <wbr />
            &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
            <wbr />
            &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
            <wbr />
            &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
            <wbr />
            &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
            <wbr />
            &nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;
          </div>
        </div>
        <Head />
        <Body
          className="bg-background text-foreground m-0 pt-2.5 px-2.5 pb-8"
          style={{
            fontFamily: 'sans-serif'
          }}
        >
          <Section>
            <Row>
              <Column className="text-center py-6">
                <Link href={rootBaseUrl}>
                  <Img
                    src={`${rootBaseUrl}/images/cmni-logo-light.png`}
                    alt="Create My Next Idea Logo"
                    className="w-[118px] h-[28px] mx-auto"
                  />
                </Link>
              </Column>
            </Row>
          </Section>

          <Container className="max-w-[600px] mx-auto bg-paper rounded-[8px] pt-2.5">
            <Section className="px-4 mt-2">
              <Heading as="h1" className="mt-0 mb-2 text-2xl">
                {title}
              </Heading>
            </Section>

            <Section className="px-4">{children}</Section>

            <Section className="px-4 mb-4">
              <Text className="mb-0 font-bold">
                {farewell && (
                  <>
                    <span className="mb-0 font-normal">{farewell}</span>
                    <br />
                  </>
                )}
                {signature}
              </Text>
            </Section>
          </Container>
        </Body>
      </Html>
    </Tailwind>
  );
}

BaseEmail.PreviewProps = {
  title: 'Welcome to Create My Next Idea',
  children: 'This is sample content for the base email template.',
  preview: 'Preview of the base email template',
  farewell: 'Best regards,',
  signature: 'Create My Next Idea Team'
} as BaseEmailProps;

export default BaseEmail;

export type { BaseEmailProps };
