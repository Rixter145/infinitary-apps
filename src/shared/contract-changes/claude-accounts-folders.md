# More than one Claude account on a computer that keeps a login per folder

A home may add Claude accounts beyond the default login with `inf:accounts:add`, whose options now take `claudeFolder`: `{ adopt: <folder> }` for a folder the person already signed in, or `{ make: true }` for a new one signed in here.
It may read the folders found with `inf:accounts:claude-folders` and switch an account's "Crew may use" with `inf:accounts:set-crew`.
An account view gains the optional fields `crewMayUse` and `folder`, set only where several Claude accounts can be added.
A side that does not list this change ignores the options and the fields and keeps one Claude login.
