export type AdminTicketStatus = "open" | "in_progress" | "resolved" | "closed";

export type AdminTicketMessageDto = {
  id: string;
  authorRole: "customer" | "staff";
  body: string;
  createdAt: string;
};

export type TicketStatusLogDto = {
  id: string;
  fromStatus: AdminTicketStatus | null;
  toStatus: AdminTicketStatus;
  reason: string | null;
  createdAt: string;
  actor: { id: string; firstName: string; lastName: string; email: string } | null;
};

export type AdminTicketListItemDto = {
  id: string;
  subject: string;
  status: AdminTicketStatus;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
};

export type AdminTicketDetailDto = {
  id: string;
  subject: string;
  status: AdminTicketStatus;
  createdAt: string;
  updatedAt: string;
  messages: AdminTicketMessageDto[];
  statusLogs?: TicketStatusLogDto[];
};

export type AdminTicketPageDto = {
  items: AdminTicketListItemDto[];
  total: number;
  page: number;
  pageSize: number;
};

export type AdminTicketQuery = {
  page?: number;
  pageSize?: number;
  status?: AdminTicketStatus;
};

/**
 * Allowed status moves, mirroring the backend rules exactly: `closed` is
 * terminal and can never reopen; every other status may move to any other
 * status (including backwards). The backend is the authority — this map only
 * drives which actions the UI offers.
 */
export const TICKET_TRANSITIONS: Readonly<
  Record<AdminTicketStatus, readonly AdminTicketStatus[]>
> = {
  open: ["in_progress", "resolved", "closed"],
  in_progress: ["open", "resolved", "closed"],
  resolved: ["open", "in_progress", "closed"],
  closed: [],
};
