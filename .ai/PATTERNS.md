# Patterns

Concrete, copy-follow patterns for this repo. Match these when adding code. Every example is a real file you can open.

## Backend: the 4-layer module

Data flows one direction: **routes → service → repository → factory**. Keep each layer's concern strict.

**Route (thin).** Validate with a `@repo/contracts` Zod schema via `schema.parse(body)` so a failure throws `ZodError` → the global handler returns the full issues array. No business logic. `apps/backend/src/modules/users/routes.ts`:

```ts
export const usersRoutes = new Elysia()
  .get('/api/users', ({ query }) =>
    getUserService().listUsers({ page: Number(query.page ?? 1) /* ... */ })
  )
  .post(
    '/api/users',
    async ({ body, set }) => {
      const parsed = createUserBodySchema.parse(body); // ZodError → 400 issues[]
      const user = await getUserService().createUser(parsed);
      set.status = 201;
      return user;
    },
    { parse: 'json' }
  );
```

**Service (business rules, library-agnostic).** No HTTP / Elysia / auth. Throw domain errors from `apps/backend/src/lib/errors.ts`. `apps/backend/src/modules/users/user-service.ts`:

```ts
export class UserService {
  constructor(private readonly repo: UserRepository) {}
  async createUser(params: CreateUserParams) {
    if (await this.repo.findByEmail(params.email)) {
      throw new ConflictError('A user with this email already exists'); // → 409
    }
    return this.repo.insert({ id: crypto.randomUUID(), ...params });
  }
}
```

**Repository (all Drizzle).** The only layer that imports `db` and writes queries. Returns plain rows/shapes.

**Factory (lazy singleton).** `apps/backend/src/modules/users/factory.ts`:

```ts
let instance: UserService | undefined;
export function getUserService(): UserService {
  // biome-ignore lint/suspicious/noAssignInExpressions: intentional lazy-init singleton
  return (instance ??= new UserService(new UserRepository(db)));
}
```

**Module barrel.** `apps/backend/src/modules/users/index.ts`:

```ts
export const usersModule = new Elysia({ name: 'users-module' }).use(usersRoutes);
export { getUserService } from './factory';
```

### Adding a new backend module

1. Create `apps/backend/src/modules/<domain>/` with `routes.ts`, `<domain>-service.ts`, `<domain>-repository.ts`, `factory.ts`, `index.ts`, `__tests__/`.
2. Put request/response Zod schemas in `@repo/contracts` (`packages/contracts/src/<domain>.ts`) — they must be pure and are shared by both apps.
3. Repository imports `db` from `@repo/db`. Service takes the repository via constructor. Factory lazily wires them.
4. Routes call `schema.parse(...)` then the service. Throw domain errors for non-2xx; let the global handler map them. For protected routes, use `requireSession(request.headers)` / `requireAbility(request.headers, action, subject)` from `apps/backend/src/lib/guards.ts`.
5. Register the module barrel in `apps/backend/src/index.ts` with `.use(<domain>Module)`.
6. Add unit tests for the service and integration tests (real `postgres:17`) for the repository/route — see [`TESTING.md`](TESTING.md).

## Web-app: Eden call from a hook

Call the backend through the typed Eden client (`apps/web-app/lib/api.ts`). Eden returns `{ data, error }`; surface backend error messages with `edenErrorMessage(error, fallbackKey)`. From `use-organizations.ts`:

```ts
import { api, edenErrorMessage } from '@/lib/api';

async function fetchOrganizations(params): Promise<PaginatedResult<Organization>> {
  const { data, error } = await api.api.organizations.get({ query: { ...params } });
  if (error) throw new Error(edenErrorMessage(error, 'admin_orgs_toast_error_fetch'));
  return data as unknown as PaginatedResult<Organization>;
}
```

Path → property chain: `api.api.organizations.get()` → `GET /api/organizations`; `api.api.organizations({ id }).put(data)` → `PUT /api/organizations/:id`; `.post(body)` / `.delete()` likewise.

## React Query hook naming

Route-scoped hooks live in `_hooks/` next to the route. Naming distinguishes responsibility:

- **`use-<entities>` (plural)** — list/query hooks. `useQuery` for collections with pagination/sorting/URL state (via `nuqs`). Example: `useOrganizations` in `app/admin/(app)/organizations/_hooks/use-organizations.ts`.
- **`use-<entity>` (singular)** — mutations + entity-scoped display state. `useMutation` for create/update/delete, may include a by-id `useQuery`. Toasts handled inside `onSuccess`/`onError`. Example: `useOrganization` in `.../_hooks/use-organization.ts`.
- **`use-<entity>-generation`** — AI generation orchestration only. Generate → persist via API → invalidate the query. Never holds display state.

The query is the single source of truth for display data.

**Exported-name convention** (from `use-organization.ts`):

```ts
const {
  mutateAsync: createOrganization,
  isPending: isPendingCreatingOrganization,
  error: createOrganizationError
} = useMutation({ /* ... */ });
```

Pattern: `mutateAsync: <verb><Entity>`, `isPending: isPending<Verb>ing<Entity>`, `error: <verb><Entity>Error`.

## Cache invalidation (non-negotiable)

Any mutation that changes displayed data MUST invalidate so the UI updates without a manual refresh. Pick by data source:

- **React Query data:** call `queryClient.invalidateQueries({ queryKey: [...] })` inside the mutation's `onSuccess`, co-located in the `use-<entity>` hook. From `use-organization.ts`:

  ```ts
  onSuccess: (_, variables) => {
    toast.success(t('admin_orgs_toast_updated'));
    queryClient.invalidateQueries({ queryKey: ['organizations'] });
    queryClient.invalidateQueries({ queryKey: ['all-organizations'] });
    queryClient.invalidateQueries({ queryKey: ['organization', variables.id] });
  }
  ```

- **Server Component data** (anything read by RSCs via `getSession()` / `backendGetJson`): call `router.refresh()` from `next/navigation` after the mutation resolves. When the mutation depends on a webhook (Stripe), sync the DB **inline** in the backend route before responding so the RSC re-read sees fresh state — the billing routes call `syncSubscriptionToOrg(sub)` inline (`apps/backend/src/modules/billing/routes.ts`).
- **Both:** if a mutation affects an RSC read AND a `useQuery`, do both.

Anti-patterns to reject: telling the user to refresh; `router.push(samePath)` instead of `router.refresh()`; storing API response in `useState` as truth instead of invalidating the query.

## Form pattern

`react-hook-form` + `@hookform/resolvers/zod` + `useTransition` for pending state. The `@repo/ui` `Input` accepts `{...register('field')}`, `error`, and `label` directly. From `app/auth/_components/forgot-password-form.tsx`:

```ts
const [isPending, startTransition] = useTransition();
const { register, handleSubmit, formState: { errors } } = useForm<ForgotPasswordSchema>({
  resolver: zodResolver(forgotPasswordSchema)
});
// ...
<Input
  label={t('auth_login_email_label')}
  error={errors.email?.message ? t(errors.email.message) : undefined}
  {...register('email')}
/>
```

## Validators store i18n keys, not English

Zod schemas in `_validators/` put a **dictionary key** in each `.message`; the component translates it via `t(errors.field?.message)`. Never hardcode English. From `.../organizations/_validators/organization.ts`:

```ts
export const createOrganizationSchema = z.object({
  name: z.string().min(1, 'admin_orgs_form_validation_name_required').max(100),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'admin_orgs_form_validation_slug_invalid')
});
```

## Internationalization

Every piece of user-facing copy lives in a dictionary — never hardcoded in components, hooks, validators, metadata, or toasts.

- **Where copy lives:** the admin scope's dictionaries at `apps/web-app/app/admin/_i18n/dictionaries/` (`en.json`). Admin copy is English-first today; the `pt` loader falls back to the `en` dictionary (`apps/web-app/app/admin/_i18n/server.ts`). Keep keys flat, lowercase, underscore-separated, feature-namespaced (`admin_orgs_*`, `auth_login_*`, `setup_*`).
- **How to read it:**
  - Client components: `const { t } = useI18n()` from `@/lib/i18n`.
  - Server components / route handlers / `generateMetadata`: `const { t } = await getI18n()` from `@/app/admin/_i18n/server`.
- **Dates:** pull the active date-fns locale via `useDateLocale()` (`@/app/admin/_i18n/use-date-locale`) and pass it to date-fns (`formatDistance(date, now, { locale })`).

## Date formatting

Always use `date-fns` (`format`, `formatDistance`, …). Never `toLocaleDateString()` or manual formatting. Always pass a locale for relative timestamps.

## Private function prefix

Prefix internal/private helpers not returned or exported with `_` (e.g. `_cookieHeader`, `_reviveOrganization` in `apps/web-app/lib/auth-guards.ts`; `_describeError` in the billing routes). Makes hook/module-internal helpers easy to spot.
