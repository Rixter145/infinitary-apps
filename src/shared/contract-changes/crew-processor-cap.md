# A processor limit for crew work on Windows computers

New requests `inf:devices:crew-cap` and `inf:devices:crew-cap:set` read and save, for each Windows computer, whether crew work is held to a share of its processors while the captain uses it, and which share; the push `inf:devices:crew-cap-changed` carries every row after a change.
The load order a home sends a computer that runs work may carry that computer's row as `cap`, which it saves and applies; a computer from before ignores the field and holds no limit.
A view of a home from before gets neither request and draws no limit on any row.
