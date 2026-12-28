# What every number in Bream has to be

Written from the plan for whoever checks the app. `expected.mjs` was made from this page alone, by someone who never saw the app's code: it is the second opinion. Change it when this page changes, never to agree with the app. `tests/second-opinion.test.cjs` holds both against each other on made-up walkers.

## What is given
- `truth/*.json`: what is really in a phone's Health. `days: [{ day, steps, metres, flights, kcal, minutes? }]` one entry a day, oldest first, the last is today; `hours`: look at the file. `minutes` is missing on iPhone simulators. 0 steps in
  this file means less than one whole step: the same as nothing to be seen. A day that is missing in the file, or a value that is missing, is "nothing to be seen", which is never 0.
- The walker's own settings: goals `[{ from: 'YYYY-MM-DD', steps }]` oldest first, rest days a week (0 to 5, normally 2), walks kept in the app `[{ day, metres, steps, seconds, brisk }]`, weighings `[{ at (milliseconds since 1970), kg }]`, height in metres, year of birth.

## Days
- A day is a text `YYYY-MM-DD`. A week is Monday to Sunday. "Today" is a parameter, never the clock of this Mac. A whole day is one before today.
- **Steps of a day**: rounded down to a whole number. If any day has steps, a today without any is 0. The same for distance, kcal and minutes, except that they are not rounded before adding up.
- **Total** of a stretch: all days in it up to today, today included. **Average a day**: only whole days with more than 0, today left out; rounded down for steps. None such: no average. **Best day**: the highest, today may be it; of two equal ones the earlier.
- **Best week**: the calendar week with the highest total, the running one may be it. **Best month**: the calendar month with the highest average a day, only months with at least 14 whole days with steps. **Record begins**: the first day with steps.
- **Compared with before**: average of this stretch less average of the one before (week with the week before, month with the month before, year with the year before; a day: its steps less those of the day before; today is not over and is compared with nothing), only when both have one; each average rounded down first, for every measure, so that the difference is that of the two numbers one has seen.
- **Year**: twelve months, each its average a day by the same rule.

## Goal
- **Typical day**: the median of the whole days among the last 28 days before today that have at least 100 steps; of an even number, the middle of the two middle ones, rounded down; fewer than 7 such days: none.
- **Proposed goal**: typical × 1.15 under 5 000, × 1.10 under 7 500, × 1.05 under 10 000 but at most 10 000, from 10 000 on the typical day itself; rounded to the nearest 250 when the result is under 5 000, else to the nearest 500; at least 500, at most 40 000.
- **Goal of a day**: the newest one whose `from` is on or before it. The very first goal also holds for the earlier days of its own week, from that Monday. Before that: none.
- **Reached**: a goal holds on the day and its steps are at least the goal.
- **Week**: wanted = 7 − rest days; done = days of this week with the goal; full = done ≥ wanted.
- **Series**: count the days with the goal back from today. Today without it changes nothing. In each calendar week (Monday to Sunday) up to `rest` past days without the goal are forgiven; one more, counted from the newest to the oldest, ends the series at that day.
  A day before the first goal holds ends it too. A day with a goal and nothing to be seen counts as one without the goal.
- **Longest series**: the longest that this counting would ever have shown on any day since the first goal, with its first and last day with the goal.

## Achievements: the first day on which it was true, or how far one is
One day of 5 000, 10 000, 20 000, 30 000 steps (`jour-5` `jour-10` `jour-20` `jour-30`). All distance together 42, 125, 777, 1 006, 2 850, 6 650 km (`eau-0` … `eau-5`). All floors together 110, 1 602, 2 950 (`haut-1` `haut-2` `haut-3`).
Days with the goal 1, 10, 50, 150 (`but-1` …). Full weeks 1, 4, 12, 40, a week counts on the day it becomes full (`sem-1` …). Ten days with the goal within one season: spring March to May, summer June to August, autumn September to November, winter December to February
as one winter (`printemps` `ete` `automne` `hiver`). Walks 1, 10, 50, and one walk of 10 km (`bal-1` `bal-10` `bal-50` `bal-long`). `retour`: a day with steps after three or more whole days without any, not before the first steps of the record.

## Weight
- **Trend**: starts at the first weighing. Each later weighing, in the order of time: trend = trend + (1 − 0.9 ^ days since the last weighing) × (weight − trend), days as whole days of the calendar. Several weighings on one calendar day: the last one of that day counts. Weights outside 20 to 400 kg are left out.
- **Body mass index**: kg / (height × height), one decimal.
- **First small aim**: 5 % under the trend of the day it was chosen, never under the weight at which the index is 18.5.
- **The way to an aim**, three numbers with one decimal: *at the start*, the trend on the day it was chosen (the last weighing up to then, else the first); *since*, the trend now less that, both as written, and not there while nothing was weighed after the start;
  *still*, the trend now as written less the aim.

## How numbers are written (French)
`6 240` with a space that does not break (U+00A0) from 1 000 on. Distance: kilometres with one decimal, rounded down, a comma; under 1 km in metres rounded down to tens (`850 m`). Durations rounded down to minutes: `32 min`, `1 h 05`. Weight: one decimal, comma (`72,4 kg`), rounded to the nearest.

## Shown besides
- **Total ever** (Profil): every day's steps. On a small card: from 10 000 on in whole thousands (`512 k`), from a million in tenths of a million (`2,4 M`, `3 M`), never more than was counted.
- **Brisk minutes of a week**: for each day from Monday to today (of a past week: to Sunday) the greater of the exercise minutes in Health and the brisk minutes of the app's walks of that day; added up, rounded down.
- **Change of the weight over a month, three months, a year**: the trend now less the trend as it stood that long ago: at the last weighing day on or before the same date so many months earlier, or at the first one if the record is younger. None with one weighing day only.
- **Achievements of the island and of cards**: 1, 5, 10, 19 painted drawings on the island (`ile-1` `ile-5` `ile-10` `ile-19`); a new island has three. One card sent (`carte-1`), one received (`carte-2`).
- **The nearest achievement**: of those not earned, the one with the largest share of what it asks; of equal ones any.
- **A season's "how far"**: the days with the goal of the season that is running; 0 of a season that is not.
- **The island's bank**: a new island counts from the midnight of the day it is linked. With nothing placed, all those steps wait in the bank.
- **Challenge of the week**, how much it asks, from what was known before its Monday: `pas` typical day × 7 × 1.05 to the nearest 1 000, had: the week's steps. `jour` typical day × 1.5 to the nearest 500, had: the week's best day. `etages` floors of a middle week × 1.1, to whole floors. `km` distance of a middle week × 1.05 to the nearest 500 m.
  `minutes` exercise of a middle week × 1.1 to the nearest 5, at most 150, only while the middle week has under 150. A middle week: the median of the weeks with steps among the four before. `trois` the goal on three days of the week, in any order: only the first week, and only where it begins by Thursday (after that `fin`). `fin` the goal on Saturday or Sunday. `balade` a walk of 20 minutes.
  (Which kind a week gets, and so how many were done in the past, is not defined well enough to work out.)
- **Hours of a day**: an hour with no steps has nothing to be seen; the present hour of today without any is 0, as today is. The same clock hour of a day that is over is not.
- **A moon in the week**: of the days of the running week that are over, had a goal and did not reach it, the newest ones, as many as there are rest days: the ones the series passes over. An older one is left open.
- **Energy of this month** (Poids): every day's kcal of Health from the first of the month to today, added up, to the nearest 10. Only where Health counted none and a weight is known: what the month's distance takes above resting at 1.3 metres a second.
- **About how long** for a number of steps: at 100 steps a minute, to the nearest minute, at least one (« environ 12 min » to the goal, the walking a new goal asks for).
