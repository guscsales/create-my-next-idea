'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  BanIcon,
  EllipsisIcon,
  MailIcon,
  ShieldCheckIcon,
  Trash2Icon
} from 'lucide-react';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { authClient } from '@/packages/plugins/auth/auth-client';
import { useI18n } from '@/packages/plugins/i18n';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/packages/ui/core-components/alert-dialog';
import {
  Avatar,
  AvatarFallback,
  AvatarImage
} from '@/packages/ui/core-components/avatar';
import { Badge } from '@/packages/ui/core-components/badge';
import { Button } from '@/packages/ui/core-components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/packages/ui/core-components/dropdown-menu';
import {
  FormGroup,
  FormGroupContent,
  FormGroupHeader,
  FormGroupTitle
} from '@/packages/ui/core-components/form-group';
import { Input } from '@/packages/ui/core-components/input';
import { InputSelect } from '@/packages/ui/core-components/input-select';
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetForm,
  SheetHeader,
  SheetTitle
} from '@/packages/ui/core-components/sheet';
import { OrganizationsMultiSelect } from '../../organizations/_components/organization-multi-select-select';
import { useUser } from '../_hooks/use-user';
import { type CreateUserFormData, createUserSchema } from '../_validators/user';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : '';
  return (first + last).toUpperCase();
}

export interface User {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  role: string | null;
  active: boolean;
  activeOrganizationId: string | null;
  createdAt: string;
  updatedAt: string;
  organizations: { id: string; name: string }[];
}

interface UserSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user?: User | null;
  orgId?: string;
}

export function UserSheet({ open, onOpenChange, user, orgId }: UserSheetProps) {
  const { t } = useI18n();
  const isEditing = !!user;
  const { data: session } = authClient.useSession();
  const isSelf = isEditing && session?.user?.id === user.id;
  const isAdmin = session?.user?.role === 'admin';
  const [isPending, startTransition] = useTransition();
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isDeactivateDialogOpen, setIsDeactivateDialogOpen] = useState(false);
  const [isDeletingPending, startDeletingTransition] = useTransition();
  const {
    createUser,
    updateUser,
    deleteUser,
    setUserActive,
    isPendingSettingUserActive,
    resendVerification,
    isPendingResendingVerification,
    userOrganizations,
    isLoadingUserOrganizations,
    allOrganizations,
    isLoadingAllOrganizations,
    syncOrganizations,
    setActiveOrganization
  } = useUser(user?.id);

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isDirty }
  } = useForm<CreateUserFormData>({
    resolver: zodResolver(createUserSchema),
    mode: 'onChange',
    defaultValues: {
      name: '',
      email: '',
      role: 'user',
      organizationIds: orgId ? [orgId] : [],
      activeOrganizationId: undefined
    }
  });

  const watchedOrganizationIds =
    useWatch({ control, name: 'organizationIds' }) ?? [];

  const activeOrganizationOptions = useMemo(
    () =>
      allOrganizations
        .filter((org) => watchedOrganizationIds.includes(org.id))
        .map((org) => ({ label: org.name, value: org.id })),
    [allOrganizations, watchedOrganizationIds]
  );

  useEffect(() => {
    if (user && open) {
      reset({
        name: user.name,
        email: user.email,
        role: (user.role as 'admin' | 'user') ?? 'user',
        organizationIds: orgId
          ? [orgId]
          : userOrganizations.map((m) => m.organizationId),
        activeOrganizationId: user.activeOrganizationId ?? undefined
      });
    } else if (!open) {
      reset({
        name: '',
        email: '',
        role: 'user',
        organizationIds: orgId ? [orgId] : [],
        activeOrganizationId: undefined
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, open, reset, isLoadingUserOrganizations]);

  function onSubmit(data: CreateUserFormData) {
    startTransition(async () => {
      try {
        if (isEditing) {
          await updateUser({
            id: user.id,
            data: {
              name: data.name,
              email: data.email,
              role: data.role
            }
          });

          await syncOrganizations({
            userId: user.id,
            organizationIds: data.organizationIds || []
          });

          if (isAdmin && !orgId) {
            const submittedActiveOrgId = data.activeOrganizationId ?? null;
            const hasChanged =
              submittedActiveOrgId !== (user.activeOrganizationId ?? null);

            if (hasChanged) {
              await setActiveOrganization({
                userId: user.id,
                organizationId: submittedActiveOrgId
              });
            }
          }
        } else {
          const newUser = await createUser({
            name: data.name,
            email: data.email
          });

          if (
            data?.organizationIds &&
            data.organizationIds?.length > 0 &&
            newUser?.id
          ) {
            await syncOrganizations({
              userId: newUser.id,
              organizationIds: data.organizationIds || []
            });
          }
        }
        reset();
        onOpenChange(false);
      } catch {
        // toast is handled by the hook
      }
    });
  }

  function handleDelete() {
    if (!user) return;

    startDeletingTransition(async () => {
      try {
        await deleteUser(user.id);
        setIsDeleteDialogOpen(false);
        onOpenChange(false);
      } catch {
        // toast is handled by the hook
      }
    });
  }

  async function handleDeactivate() {
    if (!user) return;

    try {
      await setUserActive({ id: user.id, active: false });
      setIsDeactivateDialogOpen(false);
      onOpenChange(false);
    } catch {
      // toast is handled by the hook
    }
  }

  async function handleActivate() {
    if (!user) return;

    try {
      await setUserActive({ id: user.id, active: true });
      onOpenChange(false);
    } catch {
      // toast is handled by the hook
    }
  }

  async function handleResendVerification() {
    if (!user) return;

    try {
      await resendVerification(user.id);
    } catch {
      // toast is handled by the hook
    }
  }

  function handleClose(value: boolean) {
    if (!value) {
      reset();
    }
    onOpenChange(value);
  }

  const isActive = user?.active !== false;
  const hasMenuActions = isEditing && (!user.emailVerified || !isSelf);

  return (
    <>
      <Sheet open={open} onOpenChange={handleClose}>
        <SheetContent>
          <SheetForm onSubmit={handleSubmit(onSubmit)}>
            <SheetHeader>
              <div className="flex items-center gap-2.5 min-w-0">
                {isEditing && (
                  <Avatar size="sm">
                    {user.image && (
                      <AvatarImage src={user.image} alt={user.name} />
                    )}
                    <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
                  </Avatar>
                )}
                <div className="flex flex-col gap-px min-w-0">
                  <div className="flex items-center gap-1 min-w-0">
                    <SheetTitle className="truncate">
                      {isEditing
                        ? `${t('admin_users_form_edit_title')} - ${user.name}`
                        : t('admin_users_form_create_title')}
                    </SheetTitle>
                    {isEditing && !isActive && (
                      <Badge variant="destructive" size="sm" withPill>
                        {t('admin_users_form_badge_inactive')}
                      </Badge>
                    )}
                  </div>
                  {isEditing && (
                    <SheetDescription className="truncate">
                      {user.email}
                    </SheetDescription>
                  )}
                </div>
              </div>

              {hasMenuActions && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="size-7 text-input-icon-fg rounded-[0.4375rem]"
                    >
                      <EllipsisIcon className="size-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    {!user.emailVerified && (
                      <DropdownMenuItem
                        disabled={isPendingResendingVerification}
                        onClick={handleResendVerification}
                      >
                        <MailIcon />
                        {isPendingResendingVerification
                          ? t('admin_users_form_menu_resending_verification')
                          : t('admin_users_form_menu_resend_verification')}
                      </DropdownMenuItem>
                    )}
                    {!isSelf &&
                      (isActive ? (
                        <DropdownMenuItem
                          onClick={() => setIsDeactivateDialogOpen(true)}
                        >
                          <BanIcon />
                          {t('admin_users_form_menu_deactivate')}
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem
                          disabled={isPendingSettingUserActive}
                          onClick={handleActivate}
                        >
                          <ShieldCheckIcon />
                          {isPendingSettingUserActive
                            ? t('admin_users_form_menu_activating')
                            : t('admin_users_form_menu_activate')}
                        </DropdownMenuItem>
                      ))}
                    {!isSelf && <DropdownMenuSeparator />}
                    {!isSelf && (
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setIsDeleteDialogOpen(true)}
                      >
                        <Trash2Icon />
                        {t('admin_users_form_menu_delete')}
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </SheetHeader>

            <SheetBody>
              <div className="space-y-5">
                <FormGroup>
                  <FormGroupHeader>
                    <FormGroupTitle>
                      {t('admin_users_form_section_general')}
                    </FormGroupTitle>
                  </FormGroupHeader>

                  <FormGroupContent>
                    <Input
                      label={t('admin_users_form_label_name')}
                      placeholder={t('admin_users_form_placeholder_name')}
                      {...register('name')}
                      error={
                        errors.name?.message
                          ? t(errors.name.message)
                          : undefined
                      }
                    />
                  </FormGroupContent>

                  <FormGroupContent>
                    <Input
                      label={t('admin_users_form_label_email')}
                      placeholder={t('admin_users_form_placeholder_email')}
                      type="email"
                      {...register('email')}
                      error={
                        errors.email?.message
                          ? t(errors.email.message)
                          : undefined
                      }
                    />
                  </FormGroupContent>

                  {isAdmin && (
                    <FormGroupContent>
                      <InputSelect
                        name="role"
                        control={control}
                        label={
                          <span className="inline-flex items-center gap-2">
                            {t('admin_users_form_label_role')}{' '}
                          </span>
                        }
                        options={[
                          {
                            label: t('admin_users_form_role_user'),
                            value: 'user'
                          },
                          {
                            label: t('admin_users_form_role_admin'),
                            value: 'admin'
                          }
                        ]}
                      />
                    </FormGroupContent>
                  )}

                  {isAdmin && !orgId && (
                    <OrganizationsMultiSelect
                      name="organizationIds"
                      control={control}
                      organizations={allOrganizations}
                      loading={isLoadingAllOrganizations}
                      label={t('admin_users_form_label_organizations')}
                    />
                  )}

                  {isEditing && isAdmin && !orgId && (
                    <FormGroupContent>
                      <InputSelect
                        name="activeOrganizationId"
                        control={control}
                        label={
                          <span className="inline-flex items-center gap-2">
                            {t(
                              'admin_users_form_label_active_organization'
                            )}{' '}
                          </span>
                        }
                        loading={isLoadingAllOrganizations}
                        placeholder={
                          activeOrganizationOptions.length === 0
                            ? t(
                                'admin_users_form_placeholder_active_organization_empty'
                              )
                            : t(
                                'admin_users_form_placeholder_active_organization'
                              )
                        }
                        disabled={activeOrganizationOptions.length === 0}
                        options={activeOrganizationOptions}
                        error={
                          errors.activeOrganizationId?.message
                            ? t(errors.activeOrganizationId.message)
                            : undefined
                        }
                      />
                    </FormGroupContent>
                  )}
                </FormGroup>
              </div>
            </SheetBody>

            <SheetFooter>
              <Button
                type="submit"
                disabled={isPending || !isDirty}
                className="max-sm:order-1"
              >
                {isPending
                  ? isEditing
                    ? t('admin_users_form_button_saving')
                    : t('admin_users_form_button_creating')
                  : isEditing
                    ? t('admin_users_form_button_save')
                    : t('admin_users_form_button_create')}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => handleClose(false)}
                className="max-sm:order-2"
              >
                {t('admin_common_cancel')}
              </Button>
            </SheetFooter>
          </SheetForm>
        </SheetContent>
      </Sheet>

      <AlertDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('admin_users_form_delete_dialog_title')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              <p>
                {t('admin_users_form_delete_dialog_confirm', {
                  name: user?.name ?? ''
                })}
              </p>
              <p>{t('admin_users_form_delete_dialog_warning')}</p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('admin_common_cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleDelete}
              disabled={isDeletingPending}
            >
              {isDeletingPending
                ? t('admin_users_form_delete_dialog_button_pending')
                : t('admin_users_form_delete_dialog_button')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={isDeactivateDialogOpen}
        onOpenChange={setIsDeactivateDialogOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('admin_users_form_deactivate_dialog_title')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              <p>
                {t('admin_users_form_deactivate_dialog_confirm', {
                  name: user?.name ?? ''
                })}
              </p>
              <p>{t('admin_users_form_deactivate_dialog_warning')}</p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('admin_common_cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={handleDeactivate}
              disabled={isPendingSettingUserActive}
            >
              {isPendingSettingUserActive
                ? t('admin_users_form_deactivate_dialog_button_pending')
                : t('admin_users_form_deactivate_dialog_button')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
