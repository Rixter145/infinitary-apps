# The accounts that may work on a project

A project's settings patch (`inf:repos:configure`) gains the optional `allowedAccounts`, a list of account ids; an empty list removes the rule.
A project view gains the optional `allowedAccounts`, each pick's id and the name it had, set only when the project has a rule; a removed account stays listed.
A side that does not list this change sends no rule and reads none.
