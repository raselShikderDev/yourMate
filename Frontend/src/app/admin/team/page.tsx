"use client";

import { useEffect, useState, type FormEvent } from "react";
import { actionClass, outlineActionClass } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/shared/skeletons";
import { StatusBadge } from "@/components/shared/status-badge";
import { inviteStaff, assignRole, listTeam } from "@/features/people/api";
import type { AdminUserDto, Role } from "@/features/people/types";

const fieldClass =
  "min-h-11 w-full rounded-xl border border-border bg-background px-3 text-sm text-card-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30";
const labelClass = "flex flex-col gap-1 text-sm font-semibold";

const ASSIGNABLE: Role[] = ["CUSTOMER", "STAFF", "ADMIN", "SUPER_ADMIN"];

export default function AdminTeamPage() {
  const [items, setItems] = useState<AdminUserDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  // invite form
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"STAFF" | "ADMIN">("STAFF");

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
    try {
      const created = await inviteStaff({ email: email.trim(), firstName: firstName.trim(), lastName: lastName.trim(), password, role });
      setItems((previous) => [created, ...previous]);
      setEmail(""); setFirstName(""); setLastName(""); setPassword("");
      setNotice(`Invited ${created.email} as ${created.role}. Share the temporary password securely.`);
    } catch {
      setError("Couldn't invite this user. The email may already be in use.");
    } finally {
      setBusyId(null);
    }
  }

  async function changeRole(user: AdminUserDto, next: Role) {
    if (next === user.role) return;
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
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="yourMate / people"
        title="Team"
        description="Invite back-office users and assign roles. Role changes are Super-Admin-only."
      />

      {notice && <p role="status" className="mb-4 rounded-xl border border-border bg-card p-3 text-sm">{notice}</p>}
      {error && <p role="alert" className="mb-4 text-sm text-destructive">{error}</p>}

      <section className="mb-6 rounded-2xl border border-border bg-card p-5">
        <h2 className="mb-4 text-base font-semibold">Invite a team member</h2>
        <form onSubmit={invite} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className={labelClass}>Email<input className={fieldClass} type="email" value={email} required onChange={(e) => setEmail(e.target.value)} /></label>
          <label className={labelClass}>First name<input className={fieldClass} value={firstName} required onChange={(e) => setFirstName(e.target.value)} /></label>
          <label className={labelClass}>Last name<input className={fieldClass} value={lastName} required onChange={(e) => setLastName(e.target.value)} /></label>
          <label className={labelClass}>Temporary password<input className={fieldClass} type="text" value={password} required minLength={12} onChange={(e) => setPassword(e.target.value)} /></label>
          <label className={labelClass}>Role
            <select className={fieldClass} value={role} onChange={(e) => setRole(e.target.value as "STAFF" | "ADMIN")}>
              <option value="STAFF">Staff</option>
              <option value="ADMIN">Admin</option>
            </select>
          </label>
          <div className="flex items-end"><button type="submit" className={actionClass} disabled={busyId === "invite"}>{busyId === "invite" ? "Inviting…" : "Send invite"}</button></div>
        </form>
      </section>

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
                <div className="flex items-center gap-2">
                  <StatusBadge tone={user.role === "SUPER_ADMIN" ? "accent" : user.role === "ADMIN" ? "positive" : "neutral"}>
                    {user.role.replace("_", " ")}
                  </StatusBadge>
                  <label className="sr-only" htmlFor={`role-${user.id}`}>Change role for {user.email}</label>
                  <select
                    id={`role-${user.id}`}
                    className="min-h-11 rounded-xl border border-border bg-background px-3 text-sm"
                    value={user.role}
                    disabled={busyId === user.id}
                    onChange={(e) => void changeRole(user, e.target.value as Role)}
                  >
                    {ASSIGNABLE.map((option) => <option key={option} value={option}>{option.replace("_", " ")}</option>)}
                  </select>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
