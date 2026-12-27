import { z } from "zod";
import { MAX_NAMES, MAX_NAME_LENGTH } from "@/types/media";

/** A list of short texts as the API accepts it, such as a book's authors. `one` names an item in the messages. */
export const nameListSchema = (one: string, maxItems = MAX_NAMES, maxLength = MAX_NAME_LENGTH) =>
  z
    .array(z.string().trim().min(1).max(maxLength, `Keep each ${one} under ${maxLength} characters`))
    .max(maxItems, `List at most ${maxItems} ${one}s`);
