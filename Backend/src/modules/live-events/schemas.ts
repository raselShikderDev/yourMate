import { z } from "zod";

/** Body for inserting a live event (demo write returning a txid). */
export const createLiveEventSchema = z.object({
  message: z.string().min(1).max(200),
});

export type CreateLiveEvent = z.infer<typeof createLiveEventSchema>;
