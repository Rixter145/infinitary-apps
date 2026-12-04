import type { AccountView } from "@shared/accounts";
import type { RepoView } from "@shared/repos";
import type { DeviceSignIns } from "@shared/signIns";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { offeredAccounts, ProjectAccounts } from "./ProjectAccounts";

/** A project's account pick offers an account signed in on a computer that runs work, so a rule can name it (captain, 2026-12-04: "the feature wehre which acc can work"). */
const mine = { id: "acct_home", label: "Adam", providerId: "xai" } as AccountView;
const theirs = { id: "acct_there", label: "Adam", providerId: "openrouter" } as AccountView;
const mini: DeviceSignIns = {
  deviceId: "mini",
  name: "Mac mini",
  onThisMac: false,
  reach: "in-reach",
  signIns: { providers: [], accounts: [theirs], quota: null },
};
const unheard: DeviceSignIns = { ...mini, reach: "out-of-reach", signIns: null };
const ruled = {
  id: "r",
  name: "website",
  kind: "project",
  allowedAccounts: [{ id: "acct_there", label: "Adam · Mac mini" }],
} as unknown as RepoView;
const drawn = (computers: DeviceSignIns[]) =>
  renderToStaticMarkup(
    <ProjectAccounts
      repo={ruled}
      offered={offeredAccounts(ruled, [mine], computers)}
      onChange={() => {}}
    />,
  );

describe("a project's account pick and a computer that runs work", () => {
  it("offers its account, named with the computer, as the picked one", () => {
    expect(offeredAccounts(ruled, [mine], [mini])).toEqual([
      { id: "acct_home", label: "Adam" },
      { id: "acct_there", label: "Adam · Mac mini" },
    ]);
    expect(drawn([mini])).not.toContain("data-project-accounts-removed");
  });

  it("keeps it picked while the computer has said nothing yet", () => {
    expect(drawn([unheard])).toContain('checked="" value="acct_there"');
    expect(drawn([unheard])).not.toContain("data-project-accounts-removed");
  });

  it("says it was removed once no computer holds it", () => {
    expect(drawn([{ ...mini, signIns: { providers: [], accounts: [], quota: null } }])).toContain(
      "Adam · Mac mini was removed",
    );
  });
});
