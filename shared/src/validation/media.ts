import { z } from "zod";

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);

export const mediaMetaSchema = z.object({
  id: z.string().min(1).max(40),
  filename: z.string().trim().min(1).max(140),
  title: optional(200),
  alt: optional(300),
});
