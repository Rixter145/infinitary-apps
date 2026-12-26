# A command stopped for its output's size wakes its crewmate

The captain's choice on the disk cleanup plan: "Stop that command and tell its crewmate".
A program that a Claude crewmate's finished command had left running kept writing to its saved output until the file held 97.3 GB; the client watches only the commands it still runs.

What a crewmate is now told:

- A new crewmate wake, `output-stopped`: when the app stops a background command whose saved output reached 20 GB, the crewmate hears once per stop which computer, which programs, where the file is in its temporary folder and its size, and that it should read only the part it needs, delete the file, and run the command again so it writes less.
  When a program would not end, the wake says how many and asks the crewmate to end them.
- A Pi crewmate's command stopped for the same reason comes back in its ordinary `job-exit` wake, whose output ends with one line that says the app stopped it and why.

Home: the wake's words, `JOB_WORDS` in `src/core/orchestrator/jobWakes.ts`, and `renderOutput` in `src/core/jobs/jobManager.ts`.
The first mate's prompt, tools and wakes are unchanged, so its fixed context does not grow.
The host reads only typed facts: the file's size, which programs have it open, which task's command each belongs to, and whether the task is open.
