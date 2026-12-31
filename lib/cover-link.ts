import { z } from "zod";

export const COVER_LINK_MESSAGE = "Enter the cover's whole link, starting with https://.";

/** A cover on another site. Browsers can refuse to show an http picture on an https page. */
export const coverLinkSchema = z.url({ protocol: /^https$/, error: COVER_LINK_MESSAGE });
