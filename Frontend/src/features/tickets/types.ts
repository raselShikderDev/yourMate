export type TicketStatus = "open" | "in_progress" | "resolved" | "closed";

export type TicketMessageDto = {
  id: string;
  authorRole: "customer" | "staff";
  body: string;
  createdAt: string;
};

export type TicketListItemDto = {
  id: string;
  subject: string;
  status: TicketStatus;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
};

export type TicketDetailDto = {
  id: string;
  subject: string;
  status: TicketStatus;
  createdAt: string;
  updatedAt: string;
  messages: TicketMessageDto[];
};

export type TicketPageDto = {
  items: TicketListItemDto[];
  total: number;
  page: number;
  pageSize: number;
};
