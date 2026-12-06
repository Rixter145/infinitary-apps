# A project no longer picks its accounts

Upstream's Use on says on each account which projects it serves, so the project-side pick is gone: two settings for one fact would have to agree.
`app_change` `project-settings` no longer takes `allowedAccounts`.
A pick saved before this change is carried into each account's Use on at the next start (`docs/saved-data-compatibility.md`).
The fixed part does not grow: the removed words were in an action's line, which is read on demand.

Marked list of served sentences removed or altered:

- Altered, `project-settings` line of the action catalog: "allowedAccounts (the ids of the only accounts the project's tasks may use, even ones switched off for the crew; an empty list lets every account the crew may use)" is dropped; the rest of the line stays.
- Altered, the refusal of a `project-settings` change with nothing to change: `allowedAccounts` is dropped from the fields it names.
