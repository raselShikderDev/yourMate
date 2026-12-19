"use client";

import { useEffect, useState, type FormEvent } from "react";
import { actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { ConfirmModal, ReasonModal } from "@/components/shared/confirmation-modal";
import { inviteStaff, assignRole, listTeam, updateUserStatus } from "@/features/people/api";
import type { AdminUserDto, Role } from "@/features/people/types";
import { useAppSelector } from "@/store/hooks";
import { apiFieldErrors, groupFieldErrors, stripBodyPrefix, type GroupedFieldErrors } from "@/lib/validation/field-errors";

const fieldClass =
  "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-card-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";
const labelClass = "flex flex-col gap-1 text-sm font-semibold";

const ASSIGNABLE: Role[] = ["CUSTOMER", "STAFF", "ADMIN", "SUPER_ADMIN"];

/** Strip the backend's `body.` prefix so server errors land on the right field. */
function groupServerErrors(error: unknown): GroupedFieldErrors {
  const grouped = groupFieldErrors(apiFieldErrors(error));
  const byField: Record<string, string> = {};
  for (const [key, message] of Object.entries(grouped.byField)) byField[stripBodyPrefix(key)] = message;
  return { byField, summary: grouped.summary };
}

function roleTone(role: Role): "accent" | "positive" | "neutral" {
  return role === "SUPER_ADMIN" ? "accent" : role === "ADMIN" ? "positive" : "neutral";
}

export default function AdminTeamPage() {
  const currentUser = useAppSelector((s) => s.auth.data);
  const [items, setItems] = useState<AdminUserDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const isSelf = (u: AdminUserDto) => u.id === currentUser?.id;

  // Role change confirmation
  const [pendingRole, setPendingRole] = useState<{ user: AdminUserDto; next: Role } | null>(null);
  // Block / unblock confirmation
  const [pendingBlock, setPendingBlock] = useState<AdminUserDto | null>(null);
  const [blocking, setBlocking] = useState(false);

  // invite form
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"STAFF" | "ADMIN">("STAFF");
  const [inviteErrors, setInviteErrors] = useState<GroupedFieldErrors>({ byField: {}, summary: [] });

  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";
  const canManageRole = isSuperAdmin; // role dropdown SUPER_ADMIN-only
  const canBlock = (u: AdminUserDto) =>
    isSuperAdmin
      ? u.id !== currentUser?.id // super admin can block anyone but self
      : currentUser?.role === "ADMIN" && u.role === "STAFF"; // admin blocks staff only

  async function load() {
    setLoading(true);
    setError("");
    try {
      const data = await listTeam({ page: 1, pageSize: 50 });
      setItems(data.items);
    } catch {
      setError("Couldn't load the team. This area is restricted to Super Admins.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyId("invite");
    setError(""); setNotice("");
    setInviteErrors({ byField: {}, summary: [] });

    const byField: Record<string, string> = {};
    const emailValue = email.trim();
    if (!emailValue) {
      byField.email = "Email address is required.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)) {
      byField.email = "Email address must be valid.";
    }
    if (!firstName.trim()) byField.firstName = "First name is required.";
    if (!lastName.trim()) byField.lastName = "Last name is required.";
    if (!password) {
      byField.password = "Temporary password is required.";
    } else if (password.length < 12) {
      byField.password = "Temporary password must be at least 12 characters.";
    }
    if (Object.keys(byField).length) {
      setInviteErrors({ byField, summary: Object.values(byField) });
      setBusyId(null);
      return;
    }

    try {
      const created = await inviteStaff({ email: emailValue, firstName: firstName.trim(), lastName: lastName.trim(), password, role });
      setItems((previous) => [created, ...previous]);
      setEmail(""); setFirstName(""); setLastName(""); setPassword("");
      setNotice(`Invited ${created.email} as ${created.role}. Share the temporary password securely.`);
    } catch (cause) {
      const grouped = groupServerErrors(cause);
      if (grouped.byField && Object.keys(grouped.byField).length) {
        setInviteErrors(grouped);
      } else {
        // e.g. the email is already in use (409 Conflict, no invalid_params).
        setInviteErrors({ byField: {}, summary: ["Couldn't invite this user. The email may already be in use."] });
      }
    } finally {
      setBusyId(null);
    }
  }

  async function confirmRoleChange() {
    if (!pendingRole) return;
    const { user, next } = pendingRole;
    if (next === user.role) {
      setPendingRole(null);
      return;
    }
    setBusyId(user.id);
    setError(""); setNotice("");
    try {
      const updated = await assignRole(user.id, next);
      setItems((previous) => previous.map((item) => (item.id === updated.id ? updated : item)));
      setNotice(`Updated ${updated.email} to ${updated.role}.`);
    } catch {
      setError("Couldn't change this role. The last Super Admin cannot be demoted.");
    } finally {
      setBusyId(null);
      setPendingRole(null);
    }
  }

  async function confirmBlock() {
    if (!pendingBlock) return;
    const user = pendingBlock;
    setBlocking(true);
    setError(""); setNotice("");
    try {
      const updated = await updateUserStatus(user.id, { suspended: !user.suspended });
      setItems((previous) => previous.map((item) => (item.id === updated.id ? updated : item)));
      setNotice(updated.suspended ? `Suspended ${updated.email}.` : `Reinstated ${updated.email}.`);
    } catch {
      setError("Couldn't update this user's status.");
    } finally {
      setBlocking(false);
      setPendingBlock(null);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="yourMate / people"
        title="Team"
        description={
          isSuperAdmin
            ? "Invite back-office users, assign roles, and block or unblock staff."
            : "Block or unblock staff members. Inviting users and changing roles are Super-Admin-only."
        }
      />

      {notice && <p role="status" className="mb-4 rounded-xl border border-border bg-card p-3 text-sm">{notice}</p>}
      {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}

      {isSuperAdmin && (
      <section className="mb-6 rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-4 text-base font-semibold">Invite a team member</h2>
        <form onSubmit={invite} noValidate className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className={labelClass}>Email<input className={fieldClass} type="email" value={email} required aria-invalid={Boolean(inviteErrors.byField.email)} onChange={(e) => setEmail(e.target.value)} />{inviteErrors.byField.email && <span role="alert" className="text-xs font-normal text-destructive">{inviteErrors.byField.email}</span>}</label>
          <label className={labelClass}>First name<input className={fieldClass} value={firstName} required aria-invalid={Boolean(inviteErrors.byField.firstName)} onChange={(e) => setFirstName(e.target.value)} />{inviteErrors.byField.firstName && <span role="alert" className="text-xs font-normal text-destructive">{inviteErrors.byField.firstName}</span>}</label>
          <label className={labelClass}>Last name<input className={fieldClass} value={lastName} required aria-invalid={Boolean(inviteErrors.byField.lastName)} onChange={(e) => setLastName(e.target.value)} />{inviteErrors.byField.lastName && <span role="alert" className="text-xs font-normal text-destructive">{inviteErrors.byField.lastName}</span>}</label>
          <label className={labelClass}>Temporary password<input className={fieldClass} type="text" value={password} required minLength={12} aria-invalid={Boolean(inviteErrors.byField.password)} onChange={(e) => setPassword(e.target.value)} />{inviteErrors.byField.password && <span role="alert" className="text-xs font-normal text-destructive">{inviteErrors.byField.password}</span>}</label>
          <label className={labelClass}>Role
            <select className={fieldClass} value={role} onChange={(e) => setRole(e.target.value as "STAFF" | "ADMIN")}>
              <option value="STAFF">Staff</option>
              <option value="ADMIN">Admin</option>
            </select>
          </label>
          <div className="flex items-end"><button type="submit" className={actionClass} disabled={busyId === "invite"}>{busyId === "invite" ? "Inviting…" : "Send invite"}</button></div>
          {inviteErrors.summary.length > 0 && (
            <ul role="alert" className="list-disc space-y-1 pl-5 text-sm text-destructive sm:col-span-2 lg:col-span-3">
              {inviteErrors.summary.map((message) => <li key={message}>{message}</li>)}
            </ul>
          )}
        </form>
      </section>
      )}

      {loading && items.length === 0 ? (
        <div role="status" className="space-y-2">
          <span className="sr-only">Loading team</span>
          {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-16" />)}
        </div>
      ) : (
        <section aria-label="Team members" className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground">
          <ul className="divide-y divide-border">
            {items.map((user) => (
              <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{user.firstName} {user.lastName}</p>
                  <p className="break-all text-xs text-muted-foreground">{user.email}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone={user.suspended ? "negative" : "positive"}>
                    {user.suspended ? "Suspended" : "Active"}
                  </StatusBadge>
                  {canManageRole ? (
                    <>
                      <label className="sr-only" htmlFor={`role-${user.id}`}>Change role for {user.email}</label>
                      <select
                        id={`role-${user.id}`}
                        className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm"
                        value={user.role}
                        disabled={busyId === user.id || isSelf(user)}
                        title={isSelf(user) ? "You cannot change your own role" : undefined}
                        onChange={(e) => {
                          const next = e.target.value as Role;
                          if (next === user.role) return;
                          setPendingRole({ user, next });
                        }}
                      >
                        {ASSIGNABLE.map((option) => <option key={option} value={option}>{option.replace("_", " ")}</option>)}
                      </select>
                    </>
                  ) : (
                    <StatusBadge tone={roleTone(user.role)}>{user.role.replace("_", " ")}</StatusBadge>
                  )}
                  {canBlock(user) && (
                    <button
                      type="button"
                      className={user.suspended ? actionClass : outlineActionClass}
                      disabled={busyId === user.id}
                      onClick={() => setPendingBlock(user)}
                    >
                      {user.suspended ? "Unblock" : "Block"}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ReasonModal
        open={pendingRole !== null}
        onClose={() => setPendingRole(null)}
        onConfirm={() => void confirmRoleChange()}
        title={pendingRole ? `Change role to ${pendingRole.next.replace("_", " ")}` : ""}
        description={pendingRole ? `Change ${pendingRole.user.email}'s role to ${pendingRole.next.replace("_", " ")}?` : ""}
        confirmLabel="Change role"
        loading={Boolean(pendingRole && busyId === pendingRole.user.id)}
      />

      <ConfirmModal
        open={pendingBlock !== null}
        onClose={() => setPendingBlock(null)}
        onConfirm={() => void confirmBlock()}
        title={pendingBlock ? `${pendingBlock.suspended ? "Unblock" : "Block"} ${pendingBlock.email}?` : ""}
        description="They can still sign in but cannot perform any actions."
        confirmLabel={pendingBlock ? (pendingBlock.suspended ? "Unblock" : "Block") : ""}
        tone={pendingBlock && !pendingBlock.suspended ? "destructive" : "default"}
        loading={blocking}
      />
    </>
  );
}
