import { z } from "zod";

/**
 * The cap on crew programs while the person uses a Windows computer
 * (docs/heavy-runs.md, "While you use a Windows PC"): a share of all its
 * processors, saved per computer.
 */
export const CREW_CAP_SHARES = [25, 50, 75] as const;

export const crewCapShareSchema = z.union([z.literal(25), z.literal(50), z.literal(75)]);
export type CrewCapShare = z.infer<typeof crewCapShareSchema>;

export const crewCapSettingSchema = z.strictObject({
  on: z.boolean(),
  share: crewCapShareSchema,
});
export type CrewCapSetting = z.infer<typeof crewCapSettingSchema>;

export const DEFAULT_CREW_CAP: CrewCapSetting = { on: true, share: 50 };

/** One Windows computer's cap; `deviceId` is null for the computer the first mate lives on. */
export const crewCapRowSchema = z.strictObject({
  deviceId: z.string().min(1).max(64).nullable(),
  on: z.boolean(),
  share: crewCapShareSchema,
});
export type CrewCapRow = z.infer<typeof crewCapRowSchema>;
export const crewCapRowsSchema = z.array(crewCapRowSchema);
