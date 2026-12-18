import { z } from "zod";

const messageText = z.string().trim().min(1).max(2000);

export const createTicketSchema = z.object({
  subject: z.string().trim().min(1).max(160),
  body: messageText,
}).strict();

export const replySchema = z.object({
  body: messageText,
  reason: z.string().trim().max(500).optional(),
}).strict();

export const ticketStatusSchema = z.enum(["open", "in_progress", "resolved", "closed"]);

export const ticketTransitionSchema = z.object({
  to: ticketStatusSchema,
  reason: z.string().trim().min(1, "A reason is required").max(500),
}).strict();

export const ticketQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  status: ticketStatusSchema.optional(),
}).strict();

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type ReplyInput = z.infer<typeof replySchema>;
export type TicketTransitionInput = z.infer<typeof ticketTransitionSchema>;
export type TicketQuery = z.infer<typeof ticketQuerySchema>;
