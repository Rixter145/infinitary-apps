import { CLAUDE_CLIENT_MISSING_TEXT } from "@shared/claudeClient";
import type { AccountBinding } from "../accounts/accountBackend";
import { accessFlagSettings, readClaudeAccess, resolveSettingsIn } from "../claude/claudeAccess";
import { claudeClientVersion, resolveClaudeExecutable } from "../claude/claudeCli";
import {
  type ClaudeModelRow,
  claudeCatalogIsBuiltInPicker,
  claudeCatalogIsOutdated,
  claudeServedModels,
  readClaudeModelCatalog,
} from "../claude/claudeModelCatalog";
import { tryExclusiveStoreTask } from "../claude/claudeStoreLease";
import type { CatalogReader } from "./servedModels";

/**
 * The runtime read for the one subscription served by its own client
 * (docs/model-lists.md). It asks the client the account runs under - the
 * only authority on what that subscription serves on this machine - and
 * reports a failure as a failure, never as an empty catalog.
 *
 * Claude: the installed client's own account-aware catalog
 * (`supportedModels()`), read under the store lease as a one-shot that
 * DEFERS while a crewmate session holds the store - the same courtesy the
 * idle rejection request pays (claudeAuth.ts). A deferred read keeps what is in hand
 * and is retried on the next pass.
 */
export function claudeListReader(options: {
  /** The folder an account's client works in: its own, or the default login's. */
  configDir: (accountId: string) => { folder: string; bound: boolean };
  read?: (binding?: AccountBinding) => Promise<ClaudeModelRow[]>;
  clientVersion?: () => Promise<string | undefined>;
}): CatalogReader {
  const read =
    options.read ??
    (async (binding?: AccountBinding) =>
      readClaudeModelCatalog({
        utilityQos: true,
        settings: accessFlagSettings(
          await readClaudeAccess(
            binding?.via === "config-dir" ? resolveSettingsIn(binding.configDir) : undefined,
          ),
        ),
        ...(binding ? { binding } : {}),
      }));
  const version =
    options.clientVersion ??
    (async () => {
      const executable = resolveClaudeExecutable();
      return executable ? claudeClientVersion(executable) : undefined;
    });
  return async ({ accountId }) => {
    const { folder, bound } = options.configDir(accountId);
    const binding: AccountBinding | undefined = bound
      ? { via: "config-dir", configDir: folder }
      : undefined;
    const claimed = await tryExclusiveStoreTask(
      folder,
      async (): Promise<
        { ok: true; rows: ClaudeModelRow[]; version?: string } | { ok: false; error: string }
      > => {
        try {
          return { ok: true, rows: await read(binding), version: await version() };
        } catch (caught) {
          return { ok: false, error: caught instanceof Error ? caught.message : String(caught) };
        }
      },
    );
    if (!claimed.ran) return { status: "deferred" };
    const outcome = claimed.value;
    if (!outcome.ok) {
      if (outcome.error === CLAUDE_CLIENT_MISSING_TEXT)
        return { status: "failed", reason: "no_client" };
      if (/in time/i.test(outcome.error)) return { status: "failed", reason: "timeout" };
      return { status: "failed", reason: "error", detail: outcome.error };
    }
    if (claudeCatalogIsOutdated(outcome.rows, outcome.version)) {
      return {
        status: "failed",
        reason: "unrecognised",
        detail: "client catalog predates Haiku 5.5",
      };
    }
    if (claudeCatalogIsBuiltInPicker(outcome.rows)) {
      return {
        status: "failed",
        reason: "unrecognised",
        detail: "client answered with aliases only, the shape of its built-in picker",
      };
    }
    return { status: "ok", models: claudeServedModels(outcome.rows) };
  };
}
