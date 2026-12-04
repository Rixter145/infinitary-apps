# A processor limit for crew work on Windows computers

New requests `inf:devices:crew-cap` and `inf:devices:crew-cap:set` read and save, for each Windows computer, whether crew work is held to a share of its processors while the captain uses it, and which share; the push `inf:devices:crew-cap-changed` carries every row after a change.
The load order a home sends a computer that runs work may carry that computer's row as `cap`, which it saves and applies; a computer from before ignores the field and holds no limit.
To another user on the home's own PC the order may also carry `follow`, the share its crew may take while the home's person uses the PC or null, and such a computer answers with `crewUsed`, the processors its crew uses; one from before ignores `follow`, answers without `crewUsed` and is kept no part of the home's share.
A view of a home from before gets neither request and draws no limit on any row.
