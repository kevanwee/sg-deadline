---
name: sg-deadline
description: Compute Singapore legal deadlines deterministically, such as Rules of Court 2021 time periods, Limitation Act 1959 periods and contractual deemed receipt, with a derivation trace. Use whenever a Singapore procedural deadline, limitation date or notice receipt date is needed; never do the date arithmetic in prose.
---

# Singapore deadlines

Language models get date arithmetic wrong in exactly the places that matter: excluded days,
short-period rules, public holidays and rolling to the next working day. This skill makes the
arithmetic deterministic. The `sg-deadline` engine computes the date from an explicitly chosen
rule and shows every step. Your job is to choose the rule and trigger date correctly, run the
engine, and report its result and limits faithfully.

## Make the engine available

When this skill includes `runtime/sg_deadline`, its contract adapter uses that
bundled engine and calendar data ahead of any globally installed package. The
workspace assembler supplies these files from the same pinned source archive.
The adapter still needs the engine's declared Python dependencies. Use the
adapter commands below for the bundled runtime; the global CLI may be a different version.

The engine is a Python package. If `python -m sg_deadline.cli --help` fails, install the
pinned revision recorded in this skill's `TOOLKIT-SOURCE.json`, or the revision the user names:

```sh
python -m pip install "sg-deadline @ git+https://github.com/kevanwee/sg-deadline@<revision>"
```

Installation needs network access and the user's permission. If either is missing, stop and
say so; do not compute the date yourself instead. The MCP server (`sg-deadline-mcp`) is an
alternative where the host has it configured.

## Choose the rule and trigger

1. List the rules: `python -m sg_deadline.cli rules`. Each has an id, its source provision,
   and whether it has been verified against the current text.
2. Establish the trigger date from the facts: the date of service, of the judgment, of the
   breach, or of sending a notice, as the rule requires. Read each rule's notes; they state its
   trigger and when a different rule applies, such as service out of Singapore.
3. If the facts do not determine one rule or one trigger date, ask. Do not pick the more
   convenient reading. A wrong rule produces a precise, wrong date.
4. Record the choice and why. In a workflow, the rule and trigger come from task inputs that a
   person or an earlier reviewed task supplied.

## Compute and report

Use the bundled adapter, which calls the engine and returns the workflow's computation
contract:

```sh
python <this skill>/scripts/contract.py compute <rule-id> <YYYY-MM-DD>
python <this skill>/scripts/contract.py limitation <rule-id> <YYYY-MM-DD>
```

The output carries the date, the rule's source and verification status, the full trace, the
holiday years touched with their verification status, the engine revision, and limitations.
Exit code 3 means holiday data needed for the computation is missing: report that the
date cannot be computed, and do not assume there are no holidays.

Report the date with its trace. Beside the date, name the event the rule counts from and the
fact you used for it. If the user gave the date of a different event, say what you assumed and
what changes if it is wrong. For example, a notice of intention to contest counts from service
of the statement of claim, so say that you assumed it was served with the originating claim.

Lead with any limitation: an unverified rule or holiday year
must be checked against Singapore Statutes Online or the gazetted holiday list before the date
is relied upon. A limitation date is the last day to commence proceedings and is not rolled
forward to a working day; say so where it falls on a non-working day.

## Boundaries

This skill computes dates. It does not decide which proceedings to bring, whether time has
been extended by agreement or order, or whether a limitation defence applies. Court orders and
extensions change the trigger or the period; the person responsible must supply them. Never
file, serve or send anything.

Limitation anniversaries can fall outside bundled holiday coverage because they are not rolled. Retain the warning that holiday/working-day status was not checked. Do not describe missing future calendar data as verified; working-day calculations still refuse uncovered years.


## Calendar preparation and reproducibility

The contract adapter now prepares missing or stale calendars automatically from the
MOM collection on data.gov.sg, then runs the arithmetic with frozen local snapshots.
It downloads only public calendar data; matter facts and rule selections are not sent.
Downloaded calendars remain **unverified** until checked under your review procedure.
A refresh checks all published years; no source change requires editing year IDs in code.

Installed workspaces keep the cache and immutable calculation receipts below
`.legal-eng/calendars`. Standalone use defaults to the user's cache; override it with
`SG_DEADLINE_CACHE` or the adapter's `--cache-dir`. The seven-day check runs on use;
`--refresh` forces a check. After a failed check, a short cooldown prevents repeated
requests. Cached/bundled data remains usable with an explicit warning. If a required
year is absent, the adapter returns no date rather than projecting holidays.

```sh
python <this skill>/scripts/calendars.py status
python <this skill>/scripts/calendars.py refresh
python <this skill>/scripts/contract.py compute <rule-id> <date> --receipt <new-receipt.json>
python <this skill>/scripts/contract.py compute <rule-id> <date> --offline
python <this skill>/scripts/contract.py compute <rule-id> <date> --replay <receipt.json>
```

Every successful adapter calculation writes a receipt and includes source snapshot IDs
and its receipt hash in the trace without changing computation@1. Replay requires the
same engine, selected rule and inputs, uses the receipt's calendars without network
access, and rejects altered receipts. Preserve the receipt with the matter evidence.
Receipt paths cannot be overwritten. Calendar updates apply to new calculations;
review outstanding dates when the publisher amends an earlier year. Never change an
old calculation merely because the current cache has newer data.

`SG_DEADLINE_OFFLINE=1` disables automatic retrieval. An offline snapshot is reproducible,
but its age must be considered before relying on a deadline. Legal-rule currentness is
separate from calendar refresh and still requires responsible review.
