import { z } from "zod";
import type { CopyFields } from "@/lib/copies";

/** Names one press of a save button, so sending it again after a lost answer can be recognized. */
export const requestIdSchema = z.uuid();

/** Copies stored under ids made from their request's, which is how a repeat of it is found. */
export const withRequestIds = (copies: CopyFields[], requestId?: string) =>
  requestId ? copies.map((copy, index) => ({ ...copy, id: `${requestId}-${index}` })) : copies;

/** Whether this request already stored its copies here. */
export const isAlreadySaved = (stored: { id: string }[], requestId?: string): boolean =>
  requestId !== undefined && stored.some(({ id }) => id.startsWith(`${requestId}-`));
