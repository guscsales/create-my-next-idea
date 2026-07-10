import { accounts } from './schemas/accounts';
import { invitations } from './schemas/invitations';
import { members } from './schemas/members';
import { metadata } from './schemas/metadata';
import { organizations } from './schemas/organizations';
import { sessions } from './schemas/sessions';
import { signupIntents } from './schemas/signup-intents';
import { stripeEvents } from './schemas/stripe-events';
import { users } from './schemas/users';
import { verifications } from './schemas/verifications';

export const schema = {
  accounts,
  invitations,
  members,
  metadata,
  organizations,
  sessions,
  signupIntents,
  stripeEvents,
  users,
  verifications
};

export { subscriptions } from './schemas/subscriptions';
