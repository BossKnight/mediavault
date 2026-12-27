import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUserId } from "@/lib/session";

// The range of a Postgres integer. Seasons split off a long one have negative ids (lib/split-seasons.ts).
const partIdSchema = z.coerce.number().int().min(-2_147_483_648).max(2_147_483_647);

interface PartRequest {
  userId: string;
  entryId: string;
  partId: number;
}

type Read<Value> = { value: Value; refusal?: undefined } | { value?: undefined; refusal: NextResponse };

const refuse = (error: string, status: number) => ({ refusal: NextResponse.json({ error }, { status }) });

/** Who is asking about which season or episode, or the answer to send when that isn't allowed. */
export async function readPartRequest(entryId: string, partId: string): Promise<Read<PartRequest>> {
  const userId = await getCurrentUserId();
  if (!userId) return refuse("Unauthorized", 401);
  const id = partIdSchema.safeParse(partId);
  if (!id.success) return refuse("Not found", 404);
  return { value: { userId, entryId, partId: id.data } };
}

/** The edit sent with a request, or the answer to send when it isn't valid. */
export async function readEdit<Schema extends z.ZodType>(request: Request, schema: Schema): Promise<Read<z.infer<Schema>>> {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return refuse(parsed.error.issues[0]?.message ?? "Invalid request", 400);
  return { value: parsed.data };
}
