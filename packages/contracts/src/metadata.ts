import { z } from 'zod';

export const upsertMetadataBodySchema = z.object({
  entries: z.record(z.string(), z.string().nullable())
});
