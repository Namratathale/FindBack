import { z } from 'zod';

export const createClaimSchema = z.object({
  claimantName: z.string().trim().min(2).max(80),
  claimantContact: z.string().trim().min(3).max(120),
  proofMessage: z.string().trim().min(10).max(1000),
});

export const resolveClaimSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  resolutionNote: z.string().trim().max(500).default(''),
});
