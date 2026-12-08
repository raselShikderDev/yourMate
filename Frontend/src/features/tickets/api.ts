import { apiClient } from "../../lib/api/client";
import type { TicketDetailDto, TicketPageDto } from "./types";

export async function listTickets(
  query: { page?: number; pageSize?: number; status?: string } = {},
): Promise<TicketPageDto> {
  return apiClient.get("/account/tickets", { params: query }).then((res) => res.data);
}

export async function createTicket(input: {
  subject: string;
  body: string;
}): Promise<TicketDetailDto> {
  return apiClient.post("/account/tickets", input).then((res) => res.data);
}

export async function getTicket(id: string): Promise<TicketDetailDto> {
  return apiClient.get(`/account/tickets/${id}`).then((res) => res.data);
}

export async function replyToTicket(id: string, body: string): Promise<TicketDetailDto> {
  return apiClient.post(`/account/tickets/${id}/reply`, { body }).then((res) => res.data);
}
