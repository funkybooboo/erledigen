# Ideas: the canon

The idea layer: what erledigen is working toward. You would read this
when proposing work (does it serve an enshrined idea? does it fight
one?), when writing an ADR (the decision should trace back to a core
idea), or when writing the user docs (the recommendations are their
voice). Every idea is numbered, and stories, ADRs, and docs cite them
as "idea 21" the way they cite identity rules today.

Two kinds of ideas live here, with different fates:

- **Enshrined [E]** -- the system guarantees them by design. They are
  the upstream of the identity rules and the ADRs: an enshrined idea
  becomes real as a rule, a decision, or a surface, and it is never
  sold back as a setting (idea 78). Work that fights one is wrong
  work.
- **Recommended [R]** -- the way of living the system hosts. Software
  cannot force them; they are taught in the user docs and kept alive
  by the surfaces the enshrined ideas build.

The eleven identity rules ([identity.md](./identity.md)) are today's
implementation of the core below; a new rule or a superseding ADR
should be able to point at an idea here. The core is direction for
the long haul: an enshrined idea changes by a deliberate, dated edit
to this file -- git history is the record -- never by quiet drift.
The inventory is the record of the thinking: a new idea joins with the
next free number, in the group it belongs to.

This file lives in the record layer, where plain words like "habit"
are allowed by design; the living-code vocabulary rules do not apply
here.

## Part I: The enshrined core

The constitution-level ideas, each in its sharpest form.

- **8. Capture is nearly free.** Writing something down costs seconds
  and one gesture. Every extra field at write-time is a tax, and
  taxes kill systems.
- **9. One home per thing.** Every item lives in exactly one place,
  always. Nothing is filed twice; no two surfaces can disagree about
  where something lives.
- **12. Once written, never re-remembered.** The system holds it; the
  only job left is to look. Losing something trusted to it is the one
  unforgivable failure.
- **16. Two kinds of promise.** A casual day-promise and a timed
  promise to other people read differently on the page. Blurring them
  makes the page lie: everything looks equally binding, so nothing
  is.
- **17. Today is a page, not a database.** The day is finite, visible
  in one glance, and it ends. A day that scrolls forever is not a
  plan; it is an archive with ambitions.
- **19. The day's weight is visible.** The page shows how full it is.
  It advises; it never forbids.
- **20-21. The fresh page.** Every day starts new. Undone is not debt:
  no silent carry-forward with interest, no lateness counters. What
  slipped gets decided -- today, parked, or let go -- never invoiced.
- **23. Completion is felt.** Crossing something off is a small
  ceremony, not an edit. The feeling is what motivates the next one.
- **26-27. The engine carries every repeat.** A repeat is one promise
  that reappears, not many promises that pile up. Nobody hand-copies
  the same recurring thing.
- **28. All scales of repeat.** Daily, weekly, monthly, seasonal,
  yearly -- one breath of writing, pre-printed into the future.
- **30. Consistency, never shame.** Readings of practice show its
  shape ("3 of the last 4 weeks"), never a broken-streak verdict.
  Missed days are data; make-up framing beats guilt framing.
- **31. History is read-only truth.** The record shows the actual
  life, never the owed life.
- **35. Parked things age and ask.** The maybe list surfaces its old
  items for re-decision on a clock. It is never a graveyard by design.
- **47. The system schedules its own upkeep.** The review arrives like
  any other repeat -- the moment that maintains everything is not left
  to memory.
- **50-52, 55. The group is a first-class user.** A household, a
  team, a class, or a mix: the shared horizon has a surface -- one
  glance says who is doing what when; one shared truth, never two
  versions; each member's inner list stays their own.
- **57. Handwriting never moves.** Automation may place an arrival;
  it never rearranges what was written. A surface that moves rows
  under you breaks trust, and broken trust is why systems die.
- **59. Tone is a design property.** No red counters, no shame
  colors. The system's voice is a relationship held for years;
  unkindness teaches avoidance of the tool itself.
- **60-61. A mirror, not a scoreboard.** Readings reflect the whole
  life -- rest kept, big things moved, gardens tended -- and can answer
  the honest questions: "what did I actually do last month?", "what
  did I not do, and was that my choice?".
- **69. Beauty is load-bearing.** The page must be pleasant to open on
  hard days, because opening it is most of the battle.
- **70. "What now?" in under a second.** A glance answers where you
  are and what is next.
- **71. Never lose what was trusted.** What was written survives years,
  accidents, moves, and the system's own redesigns.
- **72. Organize at read-time, not write-time.** Writing never pays a
  filing tax; gathering and filtering happen afterwards in views.
- **73. The page survives paper.** Any surface must be drawable by
  hand; a design that cannot is a database performing a life.
- **74. The writing is the owner's.** Export everything, always, in
  an open, published, versioned format; import it back or carry it
  elsewhere; leaving must be as easy as staying. Full erasure is real
  -- delete-everything means gone, provably, not hidden. The system
  protects its owner from itself: scheduled backups run without being
  asked.
- **75. The system never watches back.** No telemetry, no analytics,
  no accounts demanded, no phoning home. Nothing leaves your hardware
  without you asking it to. Local logs are allowed -- they stay
  local, readable, and yours.
- **76. One system for the whole life.** Work, personal, family,
  school, side projects -- one place, because a person does not
  change tools when they change rooms. The rooms of a life are tags on
  one page, not modes or walled spaces; filter when you want one room,
  see the whole house when you do not. Honest in every room at once:
  strict enough for a deadline, gentle enough for a Saturday.
- **77. Simple but powerful, and it should feel fast.** Opens
  instantly, glances instantly, forgets it is running; if it ever
  feels slow, that is a bug to report, not a benchmark to negotiate.
  Power grows by composing simple parts -- never by multiplying
  settings, modes, or hidden basics.
- **78. Strong defaults, principled customization.** The defaults are
  the product: the system works beautifully untouched. Customization
  serves real needs -- colors, keys, density, language -- and never
  resells an enshrined idea as an option. There is no setting that
  turns debt back on, no setting that lets rows move themselves.
- **79. The system speaks when spoken to.** The app is a place you
  visit, never a companion that pokes. Interruption is the
  scarcest resource the system can spend: reminders are scarce,
  opt-in per item, kind in wording, and they guard appointments --
  promises to others at a time -- far more than they poke chores.
- **80. The system is where you are.** Capture in seconds is only
  real if the tool is at hand -- in the store, in bed, on the
  couch. The day list, writing, and crossing off must work
  one-handed on a pocket screen; the phone is where life happens.
- **81. The system teaches itself.** Nothing is tribal knowledge:
  a stranger watching over your shoulder for five minutes could
  run it. Every new surface explains itself at the moment it
  first appears, in its own voice -- no tutorial that nags.
- **82. Built for the body you have.** The system serves the human
  as they actually are: tired eyes, screen readers, keyboard-only
  hands, motion sensitivity (ADR-022 is this idea's enforcer). Who
  the product refuses to leave behind is an enshrined question,
  not a compliance checkbox.
- **83. Built to be outlived by your data.** Idea 74 makes the
  data survive the system; this idea makes the system survive the
  years: boring stack, small dependency surface, self-hostable,
  no rent-seeking -- the tool still runs a decade on.
- **84. Fumbles are forgiven.** Destructive actions are guarded or
  reversible; nothing is one-click-fatal. The trash and the
  typed-confirmation erasure are this idea wearing its working
  clothes.
- **85. The door swings both ways.** Other systems own parts of
  your life -- school, work calendars, other tools. The system is
  a port, not a prison: commitments import in, feeds and exports
  go out.

## Part II: The full inventory

The record of the thinking, grouped by the layer of life each idea
belongs to. **[E]** marks an enshrined idea, **[R]** a recommended
one.

### I. The mind -- why a system must exist at all

1. **[R] The mind is for having thoughts, not storing them.** Every
   commitment kept in your head hums in the background and taxes every
   other thought. Write it down once and the mind can be quiet; the
   quiet mind is the actual product, the list is just the tool.
2. **[R] Knowing what to do is not the hard part.** The gap between
   wisdom and action is the oldest human problem. A system cannot rely
   on you being wise at the moment of action; it has to let the
   calmer, earlier version of you decide on behalf of the tired,
   later one.
3. **[R] Willpower is a foundation to refuse.** Motivation fluctuates
   hourly; structure does not. A good system assumes zero willpower
   and still works: every pre-made decision is one you do not have to
   win.
4. **[R] You will not get everything done.** A life is a few thousand
   weeks; the possible things to do are infinite. Any system implying
   "empty the list and you are free" is lying, and you will feel the
   lie as chronic low-grade failure. The real skill is choosing what
   to fail at -- deliberately, without shame, on your own terms.
5. **[R] Busyness is not meaning.** Being busy feels virtuous and
   even doubles as a status symbol, but motion is not progress. A
   system that rewards visible activity trains you to confuse the two.
6. **[R] Empty time is not paradise.** Humans are nervous creatures;
   a completely unstructured weekend is not bliss, it is low-grade
   anxiety and a couch. The good life needs containers for rest and
   play just as much as for work.
7. **[R] Open loops are loudest at night.** An undecided, unfinished
   thing follows you to bed and circles there. The relief of naming a
   burden and putting it down is real.

### II. Capture -- getting things in

8. **[E] Capture must cost almost nothing.** Seconds, one gesture,
   one line. The test: can you write the thing down while the person
   is still talking?
9. **[E] Everything lands somewhere immediately, unsorted.** You
   never decide, at the moment an idea occurs, where it belongs. One
   front door, always unlocked; sorting happens later, at leisure, or
   never.
10. **[R] Write it in your own words, exactly as it arrived.** One
    honest line beats a formatted card; pretty capture is
    procrastination wearing a productive costume.
11. **[R] The good stuff belongs in the system too.** Books to read,
    trips to take, people to see. A system holding only chores
    teaches you to flinch every time you open it, and a system you
    flinch at is already dead.
12. **[E] Once written, never re-remembered.** The contract: you write
    it once; from then on the only job is to look. If the system
    ever loses what you trusted to it, the trust takes months to
    rebuild.

### III. The written item -- how one thing is said

13. **[R] An item should say what done looks like.** A verb and a
    visible end: not "Bob" but "call Bob about the invoice". Vague
    items are anxieties in list form, and they reliably get skipped.
14. **[R] The next step should be small enough to start.** You should
    be able to begin without a running start. An item that keeps
    sliding from day to day untouched is usually several things
    wearing one sentence.
15. **[R] Tie intentions to moments, not just to days.** "When X
    happens, I do Y" roughly doubles follow-through compared to
    merely intending. A step attached to a trigger beats a step
    attached to hope.
16. **[E] Casual promises and serious ones are different nouns.**
    "Sometime Tuesday" and "Tuesday at 3pm with people waiting" feel
    different and must read differently on the page.

### IV. The day -- the page you live on

17. **[E] Today is a page, not a database.** Finite, visible in one
    glance, and it ends.
18. **[R] A day holds a handful of real things.** People plan as if
    tomorrow will be unusually smooth; it will not be. The honest day
    is three to five big things plus small stuff; discovering this at
    6pm daily is how people conclude they are failures at
    organization.
19. **[E] The page should show its own weight.** Not to forbid
    adding -- to let you see what the eighteenth promise costs.
    Visible load is the politest form of advice.
20. **[E] Every day deserves a fresh start -- genuinely.** People
    measurably pursue goals more after temporal landmarks: a new
    week, a new month, a birthday. New pages are a real motivational
    engine, and a system that carries all residue forward with
    growing interest throws that engine away.
21. **[E] Undone is not debt.** On paper, the unfinished thing stays
    where it was written, fading; you decide whether it still
    matters. The list must never silently transfer obligation
    forward with interest. Lateness counters teach avoidance; red
    numbers teach quitting.
22. **[R] Closing the day is a real moment.** The unfinished gets
    decided -- tomorrow, parked, or let go -- and then the day is
    closed and the mind may put it down. The opposite of a closed day
    is a day that frays into the night.
23. **[E] The strike-through matters.** The small physical joy of
    crossing something off is a real mechanism, not nostalgia.
    Completion should be felt, because the feeling motivates the
    next one.
24. **[R] Days have shapes, and the shape is worth drawing.** Morning
    is not evening; Tuesday is not Saturday. A page that knows its
    own rhythm turns a flat list into a small liturgy, and liturgy is
    what removes the cost of deciding what kind of time it now is.
25. **[R] Rest and play deserve the same pen as chores.** "Walk with
    the kids" written on the page is how leisure stops losing to
    laundry. Free time that is never placed is exactly the time that
    dissolves (idea 6). Writing the good things down is their only
    reliable defense.
86. **[R] Match the work to the energy.** Light things for tired
    evenings, deep blocks for clear mornings. The page can carry
    the answer to "what fits the energy I have right now" --
    sections and personal tags are enough machinery; the rest is
    knowing yourself.

### V. Repetition -- the things that come back

26. **[E] Never carry a repeating thing by hand.** If it recurs, the
    system carries it; your only job each time is to show up, or
    consciously not.
27. **[E] A repeat is one promise, not many.** "I water the plants on
    Fridays" is a single standing commitment that reappears -- each
    appearance a new chance, never a new debt.
28. **[E] Repeats exist at every scale of a life.** Daily (coffee,
    medicine), weekly (groceries, trash), monthly (bills), seasonal
    (furnace filter), yearly (birthdays, taxes) -- all of them taken
    in one breath of writing and quietly pre-printed into the future.
29. **[R] Structure is the training wheel; the habit is the riding.**
    An external repeat is scaffolding for something being made
    internal. The proof it worked is noticing you no longer need the
    scaffold -- and being allowed to let it retire.
30. **[E] Consistency beats streaks.** Displaying a broken streak
    makes people less likely to continue; "make it up today" framing
    makes them more likely. Missed days are data. The reading shows
    the shape of the practice, and the shape is allowed to be human.
31. **[E] History is for learning, not judging.** The record of
    repeats answers "what does my actual life look like?" -- the real
    life, not the owed life. An honest, imperfect, mostly-kept record
    is a quiet pleasure.

### VI. The maybe list -- the long list of not-yet

32. **[R] "Not now" is a legitimate decision.** Deferring a wish
    without a date is honesty, not procrastination; a shame-free
    place to say "not now" is what keeps today achievable (idea 4).
33. **[R] A maybe list never revisited is a graveyard.** The value
    of parking is realized at re-deciding. The old paper practice had
    it right: once a month, copy forward what still matters -- the
    copying is the deciding; what is not worth copying dies with
    dignity.
34. **[R] Letting go is a victory worth recording.** Dropping a
    dream you once held is often growth. The release should feel
    like composting -- the idea goes back to the soil it came from --
    not like losing.
35. **[E] Parked things age visibly.** New ideas glow; old ones fade
    and eventually ask "still want me?". A maybe list without a clock
    is a museum where you curate every former self, forever.

### VII. The big things -- work that outlives the week

36. **[R] Big things are finished one visible step at a time.** The
    only question a big effort needs answered at all times: what is
    the next small step you can begin? Without one it is a wish; with
    one it is merely slow.
37. **[R] Big things deserve containers of time, not fake
    deadlines.** "I will give this two Saturdays" is honest; a made-up
    date trains you to ignore your own dates. Fix the time, flex the
    scope.
38. **[R] Progress has phases, not percentages.** Big work starts in
    a fog and ends on a slope; knowing which phase you are in tells
    you something real, "60% done" tells you nothing. The swamp in the
    middle is normal, and knowing it is normal is half of surviving
    it.
39. **[R] Some things are never finished, by design.** Health, a
    marriage, a home, being a good friend -- gardens to tend, not
    projects to complete. The only honest question for them is "when
    did I last tend this?", and the question should arrive before the
    crisis does.
40. **[R] Life is layered, and the layers should not all be visible at
    once.** You act only on the bottom layer; occasionally you climb
    and check the layers still agree. Managed only at the bottom, a
    life becomes errands; only at the top, dreams without motion.
    Both climbs should be cheap.
41. **[R] Direction is a question revisited, not a trophy
    displayed.** At the seasonal scale the useful ritual is less "did
    I hit the number?" and more "is this still what I want?" Only the
    second question can save you years.
42. **[R] Every yes spends the same coin.** There is no free
    enthusiasm; a new commitment eats the same hours as the old ones.
    The discipline is less, but better -- and if a new thing is not a
    clear yes, it is a clear no. The world applauds your yeses and is
    gone when the bill comes.
43. **[R] Know the one thing.** In any week there is usually one thing
    such that doing it makes other things easier or unnecessary.
    Naming it and giving it the best hours of the day is the
    difference between a week that moved and a week that merely
    happened.
44. **[R] Deep work needs a wall around it.** The hard, valuable
    stuff cannot live in the gaps between obligations; it needs a
    defended block, chosen in advance. A block is just a timed
    promise on the page -- no new machinery, only the discipline of
    placing it and defending it.

### VIII. Review -- the heartbeat

45. **[R] The review is the keystone.** Every failed system fails the
    same way: not from one bad day, but from no moment of stepping
    back. The weekly look-back-and-forward maintains all the other
    ideas.
46. **[R] A review is a ritual, not a browse.** Same time, same
    questions, a beginning and an end. Ritual is how anxiety becomes
    process: you run the small ceremony, and control is what is left
    over.
47. **[E] The system schedules its own maintenance.** The review
    arrives on the page like any other repeat, because the moment
    that maintains everything is exactly the moment a busy week eats
    first.
48. **[R] Reviews must be short, kind, and effective.** A review that
    becomes a guilt-backlog will be skipped within a month, and
    skipping the review is how the whole edifice quietly falls.
    Fifteen honest minutes, a few honest questions, permission to
    have had an imperfect week.
49. **[R] The week is the natural planning unit.** The day is for
    doing, the year for direction, but the week is where doing and
    direction meet -- and everyone already lives by weeks whatever
    calendar they keep. The look ahead is the moment the week stops
    happening to you.
87. **[R] Looking back is a pleasure.** The completed past is a
    warm place to visit: the done week, the done year, the trips
    taken and the projects finished -- not just counts. The
    review's gentlest section; idea 56's other half, made
    personal.

### IX. The group -- the fact that you do not live or work alone

50. **[E] The basic unit of life and work is a small group.** A
    household, a work team, a study group, a mix of them: most
    commitments worth tracking are shared -- appointments, chores,
    deadlines, deliverables, weekends. A system for one private
    mind covers, at best, half the group's commitments; the other
    half lives in negotiation, hallway conversations, and
    forgetfulness.
51. **[E] Share the horizon, not the whole mind.** The common layer --
    the when-we things -- belongs to everyone. Each person's inner
    list of small work stays their own. Sharing everything is
    surveillance dressed as teamwork; sharing nothing is how two
    people both buy milk and nobody books the dentist -- or how two
    teammates build the same thing twice.
52. **[E] Learn from the fridge calendar.** The most successful shared
    system in history: a week at a glance, a place for each person,
    readable in three seconds, teachable to no one. One glance says
    who is doing what, when. A team's wall board is the same
    species.
53. **[R] Delegation needs its own home.** The moment you hand
    something over, a new thing is born: waiting. Not done, not
    yours to do, but yours to remember -- held without becoming
    nagging.
54. **[R] A shared system must survive its least interested member.**
    If one member will not maintain the shared surface, it must
    still work for them, visible from wherever they already live.
    Otherwise it becomes one person's hobby the other is nagged
    about, which is worse than nothing.
55. **[E] Two members must never hold two versions of the truth.**
    "Who is picking up the kids" cannot be a matter of opinion. One
    shared surface for the shared facts is less about productivity
    and more about not fighting about logistics -- which, in long
    relationships, is the productivity.
56. **[R] A group's record is also its story.** Over the years
    the shared surface holds the trips taken, the projects finished,
    the birthdays kept. A couple, a team, or a class that can look
    back at "what we did this year" has something divided private
    lists can never produce.

### X. Honesty -- the system's relationship with you

57. **[E] The system must never move your handwriting.** Anything
    that rearranges itself under your eyes breaks something deeper
    than convenience: trust, and broken trust is the most common
    reason systems get abandoned. Automation may place an arrival;
    it may never reshuffle what was written.
58. **[R] A system that diverges from reality is worse than none.**
    Fake deadlines, aspirational lists, empty categories -- the system
    must reflect the actual life or become a fiction you maintain. A
    humble true page beats an impressive false one.
59. **[E] Tone is a design property.** Red counters, lateness meters,
    shame-colored badges do not produce behavior; they produce
    avoidance of the tool itself. Kindness here is not softness, it
    is engineering: the system's voice is a relationship you will be
    in every day for years.
60. **[E] What the system measures is what the life becomes.** If
    the readings show only throughput of chores, the system quietly
    optimizes you into a chore machine. Choose readings that reflect
    the whole life -- rest kept, good things protected, big things
    moved, gardens tended -- so that looking in the mirror makes you
    steer, not sprint.
61. **[E] The record should answer the honest questions.** "What did
    I actually do last month?", without your memory's flattering
    narration; and "what did I not do, and was that my choice?". A
    system that can answer both is a mirror; one that cannot is a
    scoreboard, and scoreboards only measure what was easy to count.

### XI. The long run -- years and decades

62. **[R] Life changes seasons; the system must follow.** Single,
    married, children, illness, moves, retirement -- each season
    deserves a differently shaped system. A rigid system does not go
    wrong in a new season; it shatters, and takes your trust with it.
63. **[R] The top of the ladder stays small.** Values, identity, what
    a decade is for -- one page, revisited rarely. Anything grander at
    that altitude is decoration.
64. **[R] The system must be allowed to shrink.** The moment
    maintaining the system costs more than the living it organizes,
    it gets smaller. The system is a servant with a tendency to
    promote itself to manager; the review is where its job
    description gets checked.
65. **[R] The point is that you internalize the moves.** Decide once,
    review kindly, let go with dignity, protect rest, choose what to
    fail at -- after a few years inside a good system those are
    supposed to be your habits. The system is a school; the
    curriculum is a way of living, not a set of features.

### XII. Small ideas -- craft, but not trivial

66. **[R] One place to write, always the same place.** Muscle memory
    is a real storage medium: the hand should know where it goes
    before the thought finishes.
67. **[R] Write for your tired future self.** Tonight-you is dumb and
    exhausted and loves you; leave clean, short sentences that 9pm-you
    can act on without decoding.
68. **[R] Titles short, margins long.** A line is a promise; the
    paragraph of context is what the margin is for. Keeping them
    separate keeps the page readable at a glance and rich on demand.
69. **[E] Beauty is functional.** A page pleasant to look at is a
    page you will open on hard days, and opening it is most of the
    battle. This is not vanity; it is the difference between a tool
    you visit and a tool you live in.
70. **[E] "What now?" must be answerable in under a second.** If
    glancing does not tell you where you are and what is next, you
    will answer that question somewhere worse -- in your head, at
    night, idea 7 again.
71. **[E] Never lose what was trusted to you.** What gets written
    must survive years, accidents, moves, and the system's own
    redesigns. Memory-keeping is the deepest duty; everything else is
    negotiable.
72. **[E] Organize at read-time, not write-time.** Write everything
    into the day; let views, filters, and gatherings do the sorting
    afterwards -- or the capture tax quietly murders the system.
73. **[E] The day's page should be printable.** A system you can put
    on paper is a system whose ideas survive paper. Any design that
    cannot be drawn by hand has drifted from organizing a life into
    performing a database.

### XIII. The system's promises to its owner

74. **[E] The writing is the owner's.** Everything you write belongs
    to you, not to the system. Export everything, always, in an open,
    published, versioned format; import it back or carry it to another
    tool; leaving must be as easy as staying. Deletion is real: when
    you remove something it is gone, not hidden in a drawer the
    system keeps. The system protects its owner from itself --
    scheduled automatic backups run without being asked. A life's
    record held hostage is a life's record betrayed.
75. **[E] The system never watches back.** No telemetry, no
    analytics, no accounts demanded, no phoning home, no quiet
    collection of what your life looks like. What you write about
    your family, your work, your health, your failures is between
    you, your household, and your hardware. Nothing leaves your
    hardware without you asking it to; local logs are allowed and
    stay local, readable, yours. Not collecting is not a feature
    toggle; it is who the product is.
76. **[E] One system for the whole life.** Work, personal, family,
    school, side projects -- one place, because a person does not
    change tools when they change rooms. The rooms of a life are tags
    on one page, not modes or walled spaces: filter when you want one
    room, see the whole house when you do not. The system must be
    honest in every room at once -- strict enough for a deadline,
    gentle enough for a Saturday.
77. **[E] Simple but powerful, and it should feel fast.** The system
    stays usable by a tired human in a hurry: opens instantly,
    glances instantly, forgets it is running. Feeling slow is a bug
    to report, not a benchmark to negotiate. Power grows by
    composing simple parts -- never by multiplying settings, modes,
    or hidden basics behind menus.
78. **[E] Strong defaults, principled customization.** The system
    ships opinionated and works beautifully untouched; the defaults
    are the product. Customization exists for real needs -- colors,
    keys, density, language -- not for escaping the system's own
    principles. Where an idea is enshrined, that is on purpose: there
    is no setting that turns debt back on, no setting that lets rows
    move themselves, no settings screen that sells an enshrined idea
    back as an option.
79. **[E] The system speaks when spoken to.** The app is a place
    you visit, never a companion that pokes. Interruption is the
    scarcest resource the system can spend. Reminders are scarce,
    opt-in per item, kind in wording -- and they guard
    appointments (promises to others at a time) far more than
    they poke chores. A notification surface is never a second
    inbox (ADR-014, clause 4).
80. **[E] The system is where you are.** Capture in seconds is
    only real if the tool is at hand -- in the store, in bed, on
    the couch. A day list you cannot reach from the couch fails
    idea 8 at the exact moment it matters. The day list, writing,
    and crossing off must work one-handed on a pocket screen; the
    phone is where life happens.
81. **[E] The system teaches itself.** The grammar, the lenses,
    the rituals -- none of it is tribal knowledge. The test: a
    stranger watching over your shoulder for five minutes could
    run the system. Every new surface explains itself at the
    moment it first appears, in its own voice; a tutorial that
    nags is a product failing at its own job.
82. **[E] Built for the body you have.** The system serves the
    human as they actually are: tired eyes, screen readers,
    keyboard-only hands, motion sensitivity. ADR-022 enforces
    the standard; this idea is the reason it is a value and not a
    checkbox -- who the product refuses to leave behind is
    settled at the canon level, the deepest place a product can
    refuse anything.
83. **[E] Built to be outlived by your data.** Idea 74 makes your
    data survive the system; this idea makes the system survive
    the years. Boring stack, small dependency surface,
    self-hostable, no rent-seeking: the tool should still run a
    decade on, and every technology choice gets tested against
    that sentence.
84. **[E] Fumbles are forgiven.** Destructive actions are guarded
    or reversible; nothing is one-click-fatal. The trash and the
    typed-confirmation erasure already wear this idea's working
    clothes; every future destructive verb inherits them.
85. **[E] The door swings both ways.** Other systems own parts of
    your life -- school, work calendars, other tools -- and the
    system is a port, not a prison. Commitments import in (.ics,
    CSV, other tools' exports), feeds and exports go out (ADR-009,
    ADR-035). No bridge means the commitments owned elsewhere
    quietly live outside the system, and idea 76 quietly fails.
