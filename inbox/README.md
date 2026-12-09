# Inbox

A vacancy file dropped here becomes a vacancy in the production copy of Jobtrove (Docker,
`npm run prod:up`, mounted at `/app/inbox`) within a few seconds, while it is running
(`INBOX_POLL_SECONDS`, `apps/api/src/modules/inbox`). Development (`npm run dev`) reads
`inbox-dev/` instead. Claude writes these files when you send it a link to a vacancy; a script
can too.

- One vacancy per `.json` file, named `<date>-<company>.json`.
- Imported files move to `processed/`; a file that cannot be imported moves to `failed/` with a
  `<name>.error.txt` beside it saying why.
- Everything in this folder except this README stays out of git: it is personal data.

```json
{
  "version": 1,
  "stage": "saved",
  "vacancy": {
    "title": "Senior Frontend Engineer",
    "companyName": "Lumen Labs",
    "url": "https://djinni.co/jobs/123-senior-frontend-engineer/",
    "source": "Djinni",
    "location": "Kyiv",
    "workFormat": "remote",
    "employment": "full-time",
    "seniority": "Senior",
    "salaryMin": 4500,
    "salaryMax": 5500,
    "salaryCurrency": "USD",
    "salaryPeriod": "month",
    "stack": ["React", "TypeScript"],
    "requirements": ["4+ years with React"],
    "benefits": ["Paid vacation"],
    "description": "The vacancy text, shortened.",
    "nextStep": "Prepare for the screening",
    "nextStepAt": "2026-12-11T10:00:00+02:00"
  },
  "note": "Why it is interesting",
  "contacts": [{ "name": "Iryna", "role": "Recruiter", "link": "https://t.me/iryna" }]
}
```

Only `version`, `vacancy.title` and `vacancy.companyName` are required. Leave `nextStep` out or
make it a real task ("Prepare for the screening", "Ask the recruiter about the salary"): never
"Apply" / "Відгукнутися", which only repeats the stage button. `stage` is a stage's key:
`saved`, `applied`, `screening`, `technical`, `test_task`, `final`, `offer`, `rejected`,
`archived`.

An application made before it was added here keeps its real dates: `savedAt` is the day it was
saved, and `stageHistory` lists how it moved, oldest first, each with its day (`YYYY-MM-DD`, or a
full ISO time). The last entry is where it stands now, so `stage` is then left out. No date may be
in the future or earlier than the one before it.

```json
{
  "version": 1,
  "savedAt": "2026-11-18",
  "stageHistory": [
    { "stage": "applied", "date": "2026-11-20" },
    { "stage": "screening", "date": "2026-11-27" }
  ],
  "vacancy": { "title": "Frontend Engineer", "companyName": "Polar Pay" }
}
```

With several accounts, add `"user": "<email>"` or set `INBOX_USER_EMAIL`. The full
schema is `apps/api/src/modules/inbox/inbox.schema.ts`; the same link twice is refused.
