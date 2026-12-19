import { Router } from "express";
import type { AuthPrincipal } from "../../middleware/auth.js";
import { validate } from "../../middleware/validate.js";
import {
  createTicketSchema,
  replySchema,
  ticketQuerySchema,
  ticketTransitionSchema,
} from "./schemas.js";
import {
  createTicket,
  getTicket,
  listCustomerTickets,
  listAllTickets,
  replyToTicket,
  transitionTicket,
} from "./service.js";

export const customerTicketRoutes = Router();

/** Customer: list their own tickets. */
customerTicketRoutes.get(
  "/",
  validate(ticketQuerySchema, "query"),
  async (req, res) => {
    const { userId } = res.locals.auth as AuthPrincipal;
    res.status(200).json(await listCustomerTickets(userId, res.locals.validated.query));
  },
);

/** Customer: open a ticket. */
customerTicketRoutes.post(
  "/",
  validate(createTicketSchema),
  async (req, res) => {
    const { userId } = res.locals.auth as AuthPrincipal;
    const ticket = await createTicket(userId, res.locals.validated.body);
    res.status(201).json(ticket);
  },
);

/** Customer: read one of their tickets. */
customerTicketRoutes.get("/:id", async (req, res) => {
  const { userId } = res.locals.auth as AuthPrincipal;
  const ticket = await getTicket(String(req.params.id), { userId, isStaff: false });
  res.status(200).json(ticket);
});

/** Customer: reply to their ticket. */
customerTicketRoutes.post("/:id/reply", validate(replySchema), async (req, res) => {
  const { userId } = res.locals.auth as AuthPrincipal;
  const ticket = await replyToTicket(
    String(req.params.id),
    { userId, isStaff: false },
    res.locals.validated.body,
  );
  res.status(200).json(ticket);
});

export const staffTicketRoutes = Router();

/** Staff: list all tickets. */
staffTicketRoutes.get(
  "/",
  validate(ticketQuerySchema, "query"),
  async (_req, res) => {
    res.status(200).json(await listAllTickets(res.locals.validated.query));
  },
);

/** Staff: read any ticket. */
staffTicketRoutes.get("/:id", async (req, res) => {
  const ticket = await getTicket(String(req.params.id), { userId: "", isStaff: true });
  res.status(200).json(ticket);
});

/** Staff: reply to a ticket. */
staffTicketRoutes.post("/:id/reply", validate(replySchema), async (req, res) => {
  const { userId } = res.locals.auth as AuthPrincipal;
  const ticket = await replyToTicket(
    String(req.params.id),
    { userId, isStaff: true },
    res.locals.validated.body,
  );
  res.status(200).json(ticket);
});

/** Staff: move a ticket through its lifecycle. */
staffTicketRoutes.post("/:id/transition", validate(ticketTransitionSchema), async (req, res) => {
  const { userId } = res.locals.auth as AuthPrincipal;
  const ticket = await transitionTicket(
    String(req.params.id),
    res.locals.validated.body,
    { userId, ip: req.ip ?? req.socket.remoteAddress ?? null },
  );
  res.status(200).json(ticket);
});
