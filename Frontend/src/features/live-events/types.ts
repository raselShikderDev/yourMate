/** Shape of one row in the sealed `live_events` query (raw SQL columns). */
export type LiveEventRow = {
  id: string;
  message: string;
  created_at: string;
};

/** The live_events feed item the UI consumes (camelCase DTO). */
export type LiveEventDto = {
  id: string;
  message: string;
  createdAt: string;
};
