import {
  AbilityBuilder,
  createMongoAbility,
  type MongoAbility
} from '@casl/ability';
import type { UserRole } from './roles';
import type { AppAction, AppSubject } from './subjects';

export type AppAbility = MongoAbility<[AppAction, AppSubject]>;

export function defineAbilitiesFor(role: UserRole): AppAbility {
  const { can, build } = new AbilityBuilder<AppAbility>(createMongoAbility);

  if (role === 'admin') {
    can('manage', 'all');
  }

  if (role === 'user') {
    can('read', 'Organization');
    can('read', 'Content');
    can('create', 'Content');
    can('update', 'Content');
    can('delete', 'Content');
    can('read', 'Settings');
    can('update', 'Settings');
    can('read', 'User');
  }

  return build();
}
