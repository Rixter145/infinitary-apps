import { offeringKey } from "@shared/modelSlots";
import type { ComputerPool } from "../routing/computerPool";

/**
 * The account of a computer that runs work that serves `model` there,
 * passing over one that already failed to open it (`failed`, as
 * provider/id@account): the pin or first that lists it, else another that
 * lists it, else - from a computer too old to list what it serves - the one
 * that serves its provider.
 */
export function bindingThere(
  pool: ComputerPool,
  model: { provider: string; id: string },
  failed: ReadonlySet<string> | undefined,
): string | undefined {
  const key = offeringKey(model);
  // A computer that lists what it serves names it in the ranked pool
  // (`servingNow`); an older one, the account there for its provider.
  const account = pool.servedBy ? pool.modelAccounts?.get(key) : pool.accounts.get(model.provider);
  return account !== undefined && failed?.has(`${key}@${account}`) !== true ? account : undefined;
}
