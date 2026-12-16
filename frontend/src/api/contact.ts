import type { ContactInput } from "@shared/validation/contact";
import { request } from "./http";

export function sendContactMessage(input: ContactInput) {
  return request<{ received: true }>("POST", "/api/public/contact", input);
}
