export type AppSubject =
  | 'Dashboard'
  | 'Organization'
  | 'User'
  | 'Content'
  | 'Settings'
  | 'all';

export type AppAction = 'manage' | 'read' | 'create' | 'update' | 'delete';
