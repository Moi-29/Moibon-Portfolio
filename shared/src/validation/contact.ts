import { z } from "zod";

/** Shared by the public form (client hints) and the server (authoritative). */
export const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(254),
  subject: z.string().trim().min(3, "Add a short subject.").max(150),
  message: z.string().trim().min(20, "Tell me a little more (20 characters minimum).").max(5000, "Please keep it under 5,000 characters."),
  // Spam controls: a hidden honeypot and the time the form was rendered.
  website: z.string().max(0).optional().default(""),
  startedAt: z.number().int().positive(),
});

export type ContactInput = z.input<typeof contactSchema>;
