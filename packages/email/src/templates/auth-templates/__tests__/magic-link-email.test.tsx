import { render } from '@react-email/components';
import { describe, expect, it } from 'vitest';
import MagicLinkEmail from '../magic-link-email';

const PREVIEW_PROPS = {
  magicLinkUrl: 'https://example.com/auth/magic-link/verify?token=abc123'
};

describe('MagicLinkEmail', () => {
  it('should render the magic link URL in the button', async () => {
    const html = await render(MagicLinkEmail(PREVIEW_PROPS));
    expect(html).toContain(PREVIEW_PROPS.magicLinkUrl);
  });

  it('should render the sign in CTA text', async () => {
    const html = await render(MagicLinkEmail(PREVIEW_PROPS));
    expect(html).toContain('Sign in to Create My Next Idea');
  });

  it('should render the expiration notice', async () => {
    const html = await render(MagicLinkEmail(PREVIEW_PROPS));
    expect(html).toContain('expires in 5 minutes');
  });

  it('should render the Create My Next Idea logo', async () => {
    const html = await render(MagicLinkEmail(PREVIEW_PROPS));
    expect(html).toContain('cmni-logo-light.png');
  });

  it('should render plain text version with the link', async () => {
    const text = await render(MagicLinkEmail(PREVIEW_PROPS), {
      plainText: true
    });
    expect(text).toContain(PREVIEW_PROPS.magicLinkUrl);
  });
});
