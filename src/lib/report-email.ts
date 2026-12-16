import { z } from "zod";

export const contactEmailSchema = z
  .string()
  .trim()
  .max(254)
  .email()
  .transform((value) => value.toLowerCase());
export const reportEmailRequestSchema = z.strictObject({
  email: contactEmailSchema,
  company: z.string().trim().max(120).default(""),
  website: z.string().max(200).default(""), // Honeypot; the real form leaves this empty.
});
export const reportEmailPayloadSchema = z.strictObject({
  from: z.string().min(1).max(300),
  to: z.array(contactEmailSchema).length(1),
  subject: z.literal("Your Trim savings report"),
  text: z.string().max(6000),
  html: z.string().max(16000),
});
export type ReportEmailPayload = z.infer<typeof reportEmailPayloadSchema>;
export type PrivateReportEmail = {
  id: string;
  createdAt: string;
  status: "pending" | "accepted";
  payload: ReportEmailPayload;
};
