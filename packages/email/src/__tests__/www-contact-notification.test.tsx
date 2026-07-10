import { render } from '@react-email/components';
import { describe, expect, it } from 'vitest';
import WwwContactNotificationEmail from '../templates/contact-templates/www-contact-notification';

const defaultProps = {
  name: 'Ana Ribeiro',
  email: 'ana@bakerysp.com',
  company: 'Padaria São Paulo',
  serviceLabel: 'Professional Sites',
  message: 'Hi, we want a new website for our family bakery in São Paulo.'
};

describe('WwwContactNotificationEmail', () => {
  it('renders heading text', async () => {
    const html = await render(
      <WwwContactNotificationEmail {...defaultProps} />
    );
    expect(html).toContain('New message from example.com');
  });

  it('renders the sender name', async () => {
    const html = await render(
      <WwwContactNotificationEmail {...defaultProps} />
    );
    expect(html).toContain('Ana Ribeiro');
  });

  it('renders the sender email', async () => {
    const html = await render(
      <WwwContactNotificationEmail {...defaultProps} />
    );
    expect(html).toContain('ana@bakerysp.com');
  });

  it('renders the company when provided', async () => {
    const html = await render(
      <WwwContactNotificationEmail {...defaultProps} />
    );
    expect(html).toContain('Padaria São Paulo');
  });

  it('omits the company block when not provided', async () => {
    const html = await render(
      <WwwContactNotificationEmail {...defaultProps} company={undefined} />
    );
    expect(html).not.toContain('Padaria São Paulo');
    expect(html).not.toMatch(/>Company</);
  });

  it('omits the company block when provided as empty string', async () => {
    const html = await render(
      <WwwContactNotificationEmail {...defaultProps} company="" />
    );
    expect(html).not.toMatch(/>Company</);
  });

  it('renders the service label', async () => {
    const html = await render(
      <WwwContactNotificationEmail {...defaultProps} />
    );
    expect(html).toContain('Professional Sites');
  });

  it('renders the message body', async () => {
    const html = await render(
      <WwwContactNotificationEmail {...defaultProps} />
    );
    expect(html).toContain(
      'Hi, we want a new website for our family bakery in São Paulo.'
    );
  });

  it('renders preview text with sender name and service', async () => {
    const html = await render(
      <WwwContactNotificationEmail {...defaultProps} />
    );
    expect(html).toContain('New message from Ana Ribeiro: Professional Sites');
  });

  it('renders plain text version with all fields', async () => {
    const text = await render(
      <WwwContactNotificationEmail {...defaultProps} />,
      { plainText: true }
    );

    expect(text).toContain('Ana Ribeiro');
    expect(text).toContain('ana@bakerysp.com');
    expect(text).toContain('Padaria São Paulo');
    expect(text).toContain('Professional Sites');
    expect(text).toContain(
      'Hi, we want a new website for our family bakery in São Paulo.'
    );
  });

  it('renders farewell and signature from base layout', async () => {
    const html = await render(
      <WwwContactNotificationEmail {...defaultProps} />
    );
    expect(html).toContain('Best regards,');
    expect(html).toContain('Create My Next Idea Team');
  });

  it('renders Create My Next Idea logo from base layout', async () => {
    const html = await render(
      <WwwContactNotificationEmail {...defaultProps} />
    );
    expect(html).toContain('cmni-logo-light.png');
    expect(html).toContain('Create My Next Idea Logo');
  });
});
