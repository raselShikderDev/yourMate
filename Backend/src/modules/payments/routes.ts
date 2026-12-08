import { Router } from "express";
import express from "express";
import { handlePaymentWebhook } from "./service.js";

export const paymentRoutes = Router();

// The webhook must read the raw request body so the gateway signature can be
// verified byte-for-byte. It is mounted before the global JSON parser.
paymentRoutes.post(
  "/webhook",
  express.raw({ type: "application/json", limit: "256kb" }),
  async (req, res, next) => {
    try {
      const rawBody = Buffer.isBuffer(req.body)
        ? req.body.toString("utf8")
        : JSON.stringify(req.body ?? {});
      const result = await handlePaymentWebhook(
        rawBody,
        req.get("stripe-signature"),
      );
      // Acknowledge receipt so the gateway stops retrying.
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  },
);
