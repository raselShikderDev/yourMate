import { apiClient } from "../../lib/api/client";
import type {
  AdminTicketDetailDto,
  AdminTicketPageDto,
  AdminTicketQuery,
  AdminTicketStatus,
} from "./types";

const base = "/admin/staff/tickets";

export async function listAllTickets(
  query: AdminTicketQuery = {},
): Promise<AdminTicketPageDto> {
  return apiClient.get(base, { params: query }).then((res) => res.data);
}

export async function getTicket(id: string): Promise<AdminTicketDetailDto> {
  return apiClient.get(`${base}/${id}`).then((res) => res.data);
}

export async function replyToTicket(
  id: string,
  body: string,
): Promise<AdminTicketDetailDto> {
  return apiClient.post(`${base}/${id}/reply`, { body }).then((res) => res.data);
}

export async function transitionTicket(
  id: string,
  input: { to: AdminTicketStatus; reason: string },
): Promise<AdminTicketDetailDto> {
  return apiClient
    .post(`${base}/${id}/transition`, { to: input.to, reason: input.reason })
    .then((res) => res.data);
}
