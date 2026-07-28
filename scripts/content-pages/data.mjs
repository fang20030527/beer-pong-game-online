const REQUIRED_TEXT_FIELDS = [
  "slug",
  "sectionNumber",
  "title",
  "description",
  "eyebrow",
  "h1",
  "directAnswer",
];

function assertUnique(values, label) {
  if (new Set(values).size !== values.length) {
    throw new Error(`Content pages require a unique ${label}.`);
  }
}

function validateSectionOrder(page) {
  const tocIds = page.toc.map(({ id }) => id);
  const sectionIds = page.sections.map(({ id }) => id);

  if (new Set(sectionIds).size !== sectionIds.length) {
    throw new Error(`${page.slug} requires unique section IDs.`);
  }
  if (tocIds.join("|") !== sectionIds.join("|")) {
    throw new Error(`${page.slug} table of contents must match its sections.`);
  }
}

export function validateContentPages(pages) {
  if (!Array.isArray(pages) || pages.length !== 5) {
    throw new Error("Content pages must contain exactly five definitions.");
  }

  for (const page of pages) {
    for (const field of REQUIRED_TEXT_FIELDS) {
      if (typeof page[field] !== "string" || !page[field].trim()) {
        throw new Error(`${page.slug || "Content page"} requires ${field}.`);
      }
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(page.slug)) {
      throw new Error(`${page.slug} is not a valid directory slug.`);
    }
    if (!Array.isArray(page.primaryKeywords) || page.primaryKeywords.length === 0) {
      throw new Error(`${page.slug} requires primary keywords.`);
    }
    if (!Array.isArray(page.sections) || page.sections.length < 4) {
      throw new Error(`${page.slug} requires at least four sections.`);
    }
    if (!Array.isArray(page.toc) || page.toc.length !== page.sections.length) {
      throw new Error(`${page.slug} table of contents must match its sections.`);
    }
    if (!Array.isArray(page.faqs) || page.faqs.length < 4 || page.faqs.length > 5) {
      throw new Error(`${page.slug} requires four or five FAQs.`);
    }
    if (
      !Array.isArray(page.relatedSlugs)
      || page.relatedSlugs.length < 2
      || page.relatedSlugs.length > 3
    ) {
      throw new Error(`${page.slug} requires two or three related guides.`);
    }
    validateSectionOrder(page);
  }

  const slugs = pages.map(({ slug }) => slug);
  assertUnique(slugs, "slug");
  assertUnique(pages.map(({ title }) => title), "title");
  assertUnique(pages.map(({ description }) => description), "description");
  assertUnique(pages.map(({ h1 }) => h1), "H1");

  const knownSlugs = new Set(slugs);
  for (const page of pages) {
    for (const relatedSlug of page.relatedSlugs) {
      if (relatedSlug === page.slug || !knownSlugs.has(relatedSlug)) {
        throw new Error(`${page.slug} contains an invalid related guide.`);
      }
    }
  }
}

const howToPlay = {
  slug: "how-to-play",
  sectionNumber: "01",
  title: "How to Play Beer Pong — Online Game Guide",
  description: "Learn how to play Beer Pong online with clear controls, scoring goals, shot steps, beginner corrections, and a simple practice routine.",
  eyebrow: "Player guide / Start here",
  h1: "How to Play Beer Pong",
  directAnswer: "To play Beer Pong online, aim at a cup, set a repeatable arc, hold to build power, and release to throw. Clear all ten cups while using each miss to adjust only one part of your next shot.",
  primaryKeywords: ["how to play beer pong"],
  toc: [
    { id: "controls", label: "Learn the controls" },
    { id: "first-throw", label: "Make your first throw" },
    { id: "read-results", label: "Read every result" },
    { id: "clear-rack", label: "Clear the rack" },
    { id: "practice-routine", label: "Use a practice routine" },
    { id: "browser-vs-table", label: "Browser vs. table play" },
  ],
  sections: [
    {
      id: "controls",
      heading: "How to Play Beer Pong Online: Learn the Controls",
      html: `
        <p>The game starts when the browser finishes preparing the table. On a desktop or laptop, drag across the game view to move the dotted aiming path. Hold the on-screen power control or the Space key to charge the throw, then release to send the ball forward. On mobile, rotate the device to landscape, drag with a deliberate touch, and hold the large throw control. The same idea applies on every device: direction comes first, power comes second.</p>
        <p>Do not rush through the setup. Watch the aiming guide and choose one cup before charging. A smooth drag is easier to repeat than several quick corrections. If the game is paused, resume before trying to aim. The HUD shows the cups left, total throws, and accuracy, so you never need to count during a round.</p>
        <ol class="step-list">
          <li><span><strong>Aim.</strong> Place the path over one clear target.</span></li>
          <li><span><strong>Charge.</strong> Hold until the power feels suitable.</span></li>
          <li><span><strong>Release.</strong> Let go without changing direction.</span></li>
          <li><span><strong>Review.</strong> Use the result to plan one correction.</span></li>
        </ol>`,
    },
    {
      id: "first-throw",
      heading: "Make Your First Throw",
      html: `
        <p>Choose a cup near the center of the rack for your opening attempt. A central target gives you space on both sides, making horizontal errors easier to see. Set the line through the middle of the rim, choose moderate power, and release. Treat this first throw as a reference, not a pass-or-fail test. Its job is to show how the current line, arc, and power work together.</p>
        <p>Watch the complete flight. A useful throw tells you where the ball crossed the cup line and whether it was rising, falling, or nearly flat. A gentle downward entry has more room to pass inside the rim than a very flat shot. You do not need a dramatic high arc; you need a path you can recognize and repeat. Keep your next setup visually close to the first one before making a small, purposeful change.</p>`,
    },
    {
      id: "read-results",
      heading: "Turn Each Miss Into Information",
      html: `
        <p>A short miss usually asks for slightly more power while the aiming line stays unchanged. A long miss asks for slightly less. If the distance looks correct but the ball passes left or right, preserve the power and move the line. Front-rim contact often means the throw was almost correct but needed a touch more distance or a cleaner downward path. Back-rim contact usually suggests a little too much distance.</p>
        <p>Change one variable at a time. Moving the line, raising the arc, and changing power together erases the value of the previous attempt because you cannot tell which correction helped. Start with the clearest error. Repeat any throw that reaches the target line cleanly, even if it does not sink. A close, readable miss is more useful than a wild make because it gives you a dependable base for the next shot.</p>`,
    },
    {
      id: "clear-rack",
      heading: "Understand the Goal and Clear the Rack",
      html: `
        <p>The browser game's goal is to sink a ball in every cup in the ten-cup rack. A made shot is recognized when the ball crosses the rim from above and settles inside the cup. The cup is removed automatically, the cups-left number falls, and your accuracy updates. Clear the final cup to complete the practice rack and see the result screen.</p>
        <p>The target changes as cups disappear. Early in the round, nearby cups can catch a slightly imperfect shot. Late in the round, isolated cups demand a more exact line. Use empty spaces as landmarks: they reveal how far your current target sits from the center. Avoid chasing whichever cup looks largest on screen. Select the target before aiming, keep your routine stable, and let the shrinking rack change only the direction you need.</p>`,
    },
    {
      id: "practice-routine",
      heading: "A Simple Beer Pong Practice Routine",
      html: `
        <p>A short practice routine builds more control than throwing as quickly as possible. Begin with three attempts at a center cup. Keep the line steady and focus on producing the same release. Next, make three same-line power corrections: use the first result to decide whether the following throw needs a little more or less force. Then take three attempts at a side cup while preserving the distance you just learned.</p>
        <p>Finish by clearing one full rack and recording the total throws and accuracy shown by the game. On the next rack, choose only one goal—fewer short misses, a steadier opening shot, or a better finish on isolated cups. This sequence gives each attempt a purpose without turning practice into a grind. Stop changing your technique after a successful shot; repeat it once so the motion becomes evidence rather than luck.</p>`,
    },
    {
      id: "browser-vs-table",
      heading: "How Browser Play Differs From Table Beer Pong",
      html: `
        <p>This version is a single-player browser skill game. It handles cup detection, cup removal, statistics, and the end of the rack automatically. You can practice whenever you want without arranging equipment, retrieving the ball, or waiting for another team's turn.</p>
        <p>Common table Beer Pong usually adds teams, alternating turns, physical cup placement, and house rules. Bounce shots, re-racks, redemption, and line restrictions can change between groups, so players should agree on them before starting. The basic aiming lessons still transfer: select a target, repeat a setup, and learn from one clear correction. Neither version requires alcohol. The challenge is timing and accuracy, and a physical setup can use water or another non-alcoholic option.</p>`,
    },
  ],
  faqs: [
    {
      question: "How do you throw the ball in the online Beer Pong game?",
      answer: "Drag to set the aiming direction, hold the power control or Space key to charge the throw, then release. On a phone, rotate to landscape before aiming.",
    },
    {
      question: "What is the goal of Beer Pong online?",
      answer: "The goal is to land the ball in every remaining cup and clear the ten-cup rack while keeping your throw count low and your accuracy high.",
    },
    {
      question: "Can you play this Beer Pong game on mobile?",
      answer: "Yes. Open the game in a supported mobile browser, rotate to landscape, drag to aim, and use the on-screen power control to throw.",
    },
    {
      question: "Why do my shots keep landing short?",
      answer: "Keep the same aiming line and add a small amount of power on the next throw. Changing direction and power together makes the result harder to diagnose.",
    },
    {
      question: "Do I need to download Beer Pong?",
      answer: "No. The game runs directly in a supported browser, so you can start a rack without installing an app or creating an account.",
    },
  ],
  relatedSlugs: ["rules", "aim-tips"],
};

const rules = {
  slug: "rules",
  sectionNumber: "02",
  title: "Beer Pong Rules — Browser and Table Guide",
  description: "Understand Beer Pong rules for this browser game, plus common table rules, optional house rules, re-racks, bounce shots, and winning.",
  eyebrow: "Rules desk / Know the game",
  h1: "Beer Pong Rules",
  directAnswer: "In this browser game, one player throws repeatedly and clears the ten-cup rack; a shot counts when the ball enters a remaining cup. Real-world Beer Pong commonly uses teams and alternating turns, but bounce, re-rack, and redemption rules must be agreed before play.",
  primaryKeywords: ["beer pong rules"],
  toc: [
    { id: "browser-rules", label: "Browser game rules" },
    { id: "common-table-rules", label: "Common table rules" },
    { id: "rule-comparison", label: "Compare rule choices" },
    { id: "house-rules", label: "Agree on house rules" },
    { id: "winning", label: "Finish the game" },
  ],
  sections: [
    {
      id: "browser-rules",
      heading: "Beer Pong Rules for This Browser Game",
      html: `
        <p>This browser version uses a direct single-player rule set. You begin with ten cups and may keep throwing until the rack is clear. Drag to aim, hold to choose power, and release. A shot counts when the ball enters a remaining cup from above and settles inside. The game removes that cup automatically, updates the cups-left display, and returns the ball for another attempt.</p>
        <p>There is no alternating team turn, defender, bounce bonus, re-rack request, or redemption round inside the current game. Throws and accuracy are performance measures rather than penalties. A miss increases the throw total; a make increases the number of successful shots used to calculate accuracy. Clear the last cup to win the rack. These rules are intentionally compact so the game can focus on repeatable aiming and quick practice.</p>
        <aside class="guide-note"><strong>Short version:</strong> Aim, throw, sink one cup at a time, and clear all ten. The browser handles the rest.</aside>`,
    },
    {
      id: "common-table-rules",
      heading: "A Common Starting Point for Table Rules",
      html: `
        <p>Physical Beer Pong does not have one rule set used by every group. A common starting format uses two teams, a triangle of cups at each end, and alternating turns. A player throws toward the opposing rack. When a ball lands cleanly in a cup, that cup is removed. Play continues until one team has no cups left, subject to any ending rule the group accepted before the first throw.</p>
        <p>That baseline still leaves important choices. Some groups allow bounce shots with a special value; others treat them like any other make or allow the defending team to swat them. Some offer re-racks at fixed cup counts, while others keep every cup where it stands. Throwing-line rules also vary. Use the baseline to begin the conversation, not to end it. A fair game is one in which everyone knows the same rules before scorekeeping matters.</p>`,
    },
    {
      id: "rule-comparison",
      heading: "Compare the Rules Before You Play",
      html: `
        <p>The table below separates what this website enforces from choices commonly made during physical play. “Common” does not mean official or universal; it means a useful option to discuss.</p>
        <div class="guide-table-wrap">
          <table>
            <thead><tr><th>Rule point</th><th>Browser game</th><th>Common table approach</th><th>Decide before play</th></tr></thead>
            <tbody>
              <tr><th>Turn order</th><td>One player throws continuously.</td><td>Teams often alternate turns.</td><td>Number of throws per turn and who starts.</td></tr>
              <tr><th>Bounce shots</th><td>No separate bounce bonus.</td><td>May count normally or receive a special value.</td><td>Value and whether a bounce can be defended.</td></tr>
              <tr><th>Re-racks</th><td>The remaining layout is automatic.</td><td>Players may request a tighter shape.</td><td>Allowed shapes, timing, and request limit.</td></tr>
              <tr><th>Redemption</th><td>The rack ends after the final cup.</td><td>A trailing team may receive a final chance.</td><td>Whether redemption exists and how it works.</td></tr>
              <tr><th>Win condition</th><td>Clear all ten cups.</td><td>Remove the opposing rack, then apply the agreed ending.</td><td>Overtime or tie procedure.</td></tr>
            </tbody>
          </table>
        </div>`,
    },
    {
      id: "house-rules",
      heading: "Agree on House Rules, Not Assumptions",
      html: `
        <p>House rules are optional agreements that give a group its preferred style. Common discussion points include the value of a bounce, when a re-rack can be requested, what happens when two teammates hit the same cup, whether a player's elbow may cross the table edge, and whether a ball that rolls back creates another attempt. Redemption—the final chance sometimes offered after the last cup—also belongs in this conversation.</p>
        <p>Choose only the rules your group can apply consistently. Complex exceptions slow a casual game and create disputes when nobody remembers the exact condition. State each special rule in one sentence, confirm that both sides understand it, and decide unclear cases with the least surprising interpretation. If younger players are present or the space is shared, keep the format alcohol-free and prioritize a clear throwing area over tradition.</p>
        <aside class="guide-note"><strong>Good house rule test:</strong> Can a new player understand it before one turn begins? If not, simplify it.</aside>`,
    },
    {
      id: "winning",
      heading: "How a Beer Pong Game Ends",
      html: `
        <p>In the browser game, the finish is immediate: sink the final remaining cup and the rack-cleared result appears. Your throws and accuracy summarize the round, and you can reset for another attempt. There is no hidden overtime condition.</p>
        <p>At a physical table, removing the last cup may end the game or trigger an agreed redemption attempt. If redemption succeeds, groups sometimes create a small overtime rack; other groups simply continue according to their own fixed rule. Decide this before play because changing the ending when one team is about to win feels unfair. Whatever format you choose, Beer Pong can remain a target game. Alcohol is not required, drinking should never be a penalty, and water or another non-alcoholic fill keeps cups weighted without making consumption part of the rules.</p>`,
    },
  ],
  faqs: [
    {
      question: "How many cups are used in Beer Pong?",
      answer: "This browser game starts with ten cups. A common physical setup also uses ten cups per side in a four-row triangle, although groups can agree on a smaller rack.",
    },
    {
      question: "Does a bounce shot count as two cups?",
      answer: "Not in this browser game. At a physical table, bounce value is a house rule, so decide whether it counts normally, counts for more, or can be defended before play.",
    },
    {
      question: "What is a re-rack in Beer Pong?",
      answer: "A re-rack is a request to rearrange remaining cups into a tighter or named shape. It is common in some table rules but is not part of this browser game.",
    },
    {
      question: "Is redemption required after the last cup?",
      answer: "No. Redemption is an optional ending rule. Groups that use it should agree on the number of attempts and the overtime result before the game begins.",
    },
    {
      question: "Do Beer Pong rules require alcohol?",
      answer: "No. Beer Pong works as an accuracy game without alcohol. For a physical rack, use water or another non-alcoholic option and keep separate clean cups for drinking.",
    },
  ],
  relatedSlugs: ["how-to-play", "variations", "beer-pong-setup"],
};

const aimTips = {
  slug: "aim-tips",
  sectionNumber: "03",
  title: "Beer Pong Aim Tips — Improve Every Throw",
  description: "Use practical Beer Pong aim tips to control line, arc, and power, read each miss, make smaller corrections, and build a repeatable throw.",
  eyebrow: "Accuracy lab / Better throws",
  h1: "Beer Pong Aim Tips",
  directAnswer: "Better Beer Pong aim comes from repeating one setup and changing one variable at a time. Choose a fixed cup or rim reference, preserve the line when distance is wrong, preserve the power when direction is wrong, and judge the next correction from the closest miss.",
  primaryKeywords: ["beer pong aim tips", "how to aim in beer pong"],
  toc: [
    { id: "repeatable-setup", label: "Build a repeatable setup" },
    { id: "line-arc-power", label: "Control line, arc, and power" },
    { id: "read-misses", label: "Read every miss" },
    { id: "target-order", label: "Choose a target order" },
    { id: "practice-drill", label: "Run an accuracy drill" },
  ],
  sections: [
    {
      id: "repeatable-setup",
      heading: "Build a Repeatable Aiming Setup",
      html: `
        <p>Consistency begins before the ball moves. Pick one visual reference on the target cup: the center opening, front rim, or a point where the aiming guide crosses the rack. Use the same reference for several attempts. In the browser game, begin each throw with a calm drag rather than a series of last-second swipes. On a physical table, the equivalent is a stable stance and release point.</p>
        <p>A repeatable setup does not need to look perfect. It needs to give you a known starting point. If one throw passes directly over the target but lands long, the line is already useful. Preserve it. If the distance is right but the ball travels beside the rim, preserve the power. Separating these decisions is the fastest way to discover which part of the throw actually needs work.</p>
        <aside class="guide-note"><strong>Core aiming rule:</strong> Change one variable at a time—line, arc, or power—then observe the full result.</aside>`,
    },
    {
      id: "line-arc-power",
      heading: "Control Line, Arc, and Power",
      html: `
        <p>Line decides whether the ball reaches the cup from the left, center, or right. Arc decides the angle at which it approaches the opening. Power supplies the distance. Work in that order. First align the shot with the center of a chosen cup. Next use an arc that is high enough for the ball to descend into the opening without becoming difficult to repeat. Finally add only enough power to reach the target.</p>
        <p>A very flat throw has a narrow entry window because it travels across the rim. An extremely high throw can magnify small power differences. Aim for a controlled middle path with a visible descent. When the line and arc look right, make small power changes instead of large ones. The closest successful-looking flight is your reference. Repeating that flight matters more than searching for one magical meter position.</p>`,
    },
    {
      id: "read-misses",
      heading: "Read Short, Long, and Side Misses",
      html: `
        <p>Label the result before touching the controls again. A clear label turns frustration into a correction. Use the table as a diagnosis guide, then make the smallest change that answers the miss.</p>
        <div class="guide-table-wrap">
          <table>
            <thead><tr><th>Result</th><th>Keep</th><th>Change</th></tr></thead>
            <tbody>
              <tr><th>Short</th><td>Aiming line</td><td>Add a little power.</td></tr>
              <tr><th>Long</th><td>Aiming line</td><td>Remove a little power.</td></tr>
              <tr><th>Left</th><td>Power and arc</td><td>Move the line right.</td></tr>
              <tr><th>Right</th><td>Power and arc</td><td>Move the line left.</td></tr>
              <tr><th>Front rim</th><td>Most of the setup</td><td>Add slight distance or descent.</td></tr>
              <tr><th>Back rim</th><td>Most of the setup</td><td>Reduce distance slightly.</td></tr>
            </tbody>
          </table>
        </div>
        <p>Rim contact deserves a small correction, not a new technique. If the ball circles or bounces away, remember where it first met the cup rather than where it finished. A clean miss beside the cup provides a stronger direction clue than the later rebound.</p>`,
    },
    {
      id: "target-order",
      heading: "Choose a Target Order That Teaches You",
      html: `
        <p>Start with a central or front cup because it makes the first line easy to read. After you establish distance, move to a cup on one side while keeping a similar arc and power. This progression separates distance practice from direction practice. Constantly switching between the farthest left and farthest right cups makes it harder to recognize a stable setup.</p>
        <p>As the rack shrinks, use gaps as landmarks. An isolated cup may look harder, but empty space makes a side miss obvious. Choose the cup before charging, and do not redirect toward another cup during the release. If a slightly inaccurate shot enters a neighboring cup, accept the make but remember that it did not confirm your intended line. The best target order is the one that produces clear feedback, not merely the quickest lucky rack.</p>`,
    },
    {
      id: "practice-drill",
      heading: "A Five-Step Beer Pong Accuracy Drill",
      html: `
        <ol class="step-list">
          <li><span><strong>Find the line.</strong> Take three moderate throws at one center cup without chasing power.</span></li>
          <li><span><strong>Fix distance.</strong> Keep the best line and adjust power until the ball reaches the rim.</span></li>
          <li><span><strong>Repeat the arc.</strong> Reproduce the closest flight twice before changing targets.</span></li>
          <li><span><strong>Move sideways.</strong> Choose one side cup and alter direction while preserving distance.</span></li>
          <li><span><strong>Clear a rack.</strong> Play normally and record throws, accuracy, and your most common miss.</span></li>
        </ol>
        <p>Run the drill slowly enough to name every result. On the next session, work on the miss that appeared most often. If most shots were short, build a slightly stronger baseline. If they alternated left and right, simplify the drag and release. Improvement comes from reducing variation, not forcing more attempts into the same minute. End after one focused rack while the successful reference still feels clear.</p>`,
    },
  ],
  faqs: [
    {
      question: "Which cup should I aim for first?",
      answer: "Start with a center or front cup. It gives you a clear reference and makes left, right, short, and long misses easier to diagnose.",
    },
    {
      question: "How much power should I use in Beer Pong?",
      answer: "Begin with moderate power, watch whether the ball lands short or long, and make a small correction while keeping the same aiming line.",
    },
    {
      question: "Is a high arc better than a flat throw?",
      answer: "A controlled descending arc usually offers a larger entry window than a flat path, but an extreme arc can be hard to repeat. Use a comfortable middle path.",
    },
    {
      question: "How do I fix shots that miss to one side?",
      answer: "Keep the arc and power that produced the right distance, then move only the aiming line toward the cup. Avoid changing direction and power together.",
    },
    {
      question: "Do these aim tips work on a physical table?",
      answer: "The principles do: use one target, repeat a setup, and read one variable at a time. Physical grip, stance, ball condition, and distance add extra variation.",
    },
  ],
  relatedSlugs: ["how-to-play", "variations"],
};

const variations = {
  slug: "variations",
  sectionNumber: "04",
  title: "Beer Pong Variations — Skill Game Modes",
  description: "Try Beer Pong variations for solo play, speed, accuracy, limited throws, trick shots, and friendly pass-and-play competition.",
  eyebrow: "Game modes / Change the challenge",
  h1: "Beer Pong Variations and Game Modes",
  directAnswer: "Beer Pong variations change the goal without changing the core throw. Try clearing a rack against the clock, limiting your total throws, scoring accuracy by cup difficulty, or taking turns on the same device. None of these formats requires alcohol.",
  primaryKeywords: ["beer pong variations", "beer pong game modes"],
  toc: [
    { id: "choose-mode", label: "Choose a game mode" },
    { id: "solo-modes", label: "Try solo challenges" },
    { id: "speed-limits", label: "Add speed or limits" },
    { id: "trick-shots", label: "Build a trick-shot round" },
    { id: "pass-and-play", label: "Play friendly competition" },
  ],
  sections: [
    {
      id: "choose-mode",
      heading: "Choose a Beer Pong Variation With One Clear Goal",
      html: `
        <p>A useful variation changes one part of the challenge: time, throw count, target value, shot style, or opponent. Keep the normal aim-and-throw controls so players can understand the mode immediately. Before starting, state the goal and how the result will be measured. The browser game already displays cups left, throws, and accuracy; use those numbers for scoring instead of pretending it contains a custom tournament system.</p>
        <p>For a first variation, choose the goal that matches what you want to improve. Speed rewards decisive setup. Limited throws reward patience. Accuracy scoring makes target selection important. Trick shots invite experimentation. Friendly pass-and-play adds pressure without requiring simultaneous devices. These are self-managed challenges, so a short written score or a screenshot of the result is enough.</p>`,
    },
    {
      id: "solo-modes",
      heading: "Solo Rack and Accuracy Challenge",
      html: `
        <article class="mode-card"><span>Mode 01</span><h3>Solo Rack</h3><p><strong>Goal:</strong> Clear all ten cups with no extra condition. <strong>How to score:</strong> Lowest throw total wins against your previous attempts. <strong>Best for:</strong> Learning controls and establishing a baseline.</p></article>
        <article class="mode-card"><span>Mode 02</span><h3>Accuracy Challenge</h3><p><strong>Goal:</strong> Call a specific cup before each throw. <strong>How to score:</strong> Award one point only when the called cup is made; record accidental makes separately. <strong>Best for:</strong> Direction control and honest target selection.</p></article>
        <p>The Solo Rack is the best starting point because it uses the game exactly as presented. Once your result is consistent, the Accuracy Challenge reveals whether makes are intentional. The game removes any cup that receives the ball, so you must track called-cup points yourself. Do not discard an accidental make; continue the rack, but keep the scoring distinction clear.</p>`,
    },
    {
      id: "speed-limits",
      heading: "Speed Round and Limited-Throw Challenge",
      html: `
        <article class="mode-card"><span>Mode 03</span><h3>Speed Round</h3><p><strong>Goal:</strong> Clear the rack against a timer. <strong>How to score:</strong> Fastest complete rack wins; an unfinished rack does not beat a completed one. <strong>Best for:</strong> Quicker decisions after a stable aiming method exists.</p></article>
        <article class="mode-card"><span>Mode 04</span><h3>Limited-Throw Challenge</h3><p><strong>Goal:</strong> Remove as many cups as possible within a fixed throw allowance. <strong>How to score:</strong> Count cups removed, then use accuracy as the tie-breaker. <strong>Best for:</strong> Deliberate corrections and pressure practice.</p></article>
        <p>Choose the timer or throw limit before the round and keep it unchanged between players. For a fair speed result, begin timing when the game is ready and stop when the rack-cleared screen appears. A limited-throw round works well when players have different natural speeds because everyone receives the same number of attempts.</p>`,
    },
    {
      id: "trick-shots",
      heading: "Create a Trick-Shot Round",
      html: `
        <article class="mode-card"><span>Mode 05</span><h3>Trick-Shot Round</h3><p><strong>Goal:</strong> Complete a short list of declared shot constraints. <strong>How to score:</strong> One point for each made, clearly declared challenge. <strong>Best for:</strong> Experimentation after normal aiming feels comfortable.</p></article>
        <p>Browser-friendly trick shots should change the virtual throw rather than ask for unsafe real-world movement. Try a higher controlled arc, an outside cup from a central starting line, two called side cups in sequence, or a make immediately after a deliberate power adjustment. Declare the constraint before throwing so a normal lucky make does not become a trick shot afterward.</p>
        <p>Keep the list short and possible within the current controls. The game does not verify a trick-shot condition, so players judge it themselves. If a challenge depends on a feature the game does not have—such as bouncing off a physical wall—replace it with a measurable aim, arc, or target condition.</p>`,
    },
    {
      id: "pass-and-play",
      heading: "Use Pass-and-Play for Friendly Competition",
      html: `
        <article class="mode-card"><span>Mode 06</span><h3>Pass-and-Play</h3><p><strong>Goal:</strong> Let each player complete one separate rack on the same device. <strong>How to score:</strong> Compare throws first and accuracy second, or use the chosen variation's score. <strong>Best for:</strong> Two or more players sharing one screen.</p></article>
        <p>Reset the game before each player begins and use the same device orientation and mode rules. Do not alternate inside one rack because the displayed statistics combine every attempt. Separate racks create cleaner results. If player skill differs, use a handicap such as one extra allowed throw rather than changing the controls midway.</p>
        <p>Beer Pong variations work as timing and accuracy games and do not require alcohol. For any physical version, choose water or another non-alcoholic option, keep the throwing space clear, and avoid rules that connect missing a shot with drinking. Competition is more useful when every player can focus on the target and understand the score.</p>`,
    },
  ],
  faqs: [
    {
      question: "What is the best Beer Pong variation for solo play?",
      answer: "Start with a Solo Rack and try to lower your throw total. It uses the normal game rules and creates a simple baseline for later challenges.",
    },
    {
      question: "Can two people play this browser game?",
      answer: "Yes, by pass-and-play. Each person should complete a separate reset rack, then compare throws and accuracy so the displayed statistics stay clear.",
    },
    {
      question: "How do you score a fair Speed Round?",
      answer: "Use the same device and start condition, require a complete rack, and measure from the ready state to the rack-cleared result.",
    },
    {
      question: "Which variation is easiest for beginners?",
      answer: "The Solo Rack is easiest because it adds no new rule. After a consistent result, try a fixed throw limit or called-cup Accuracy Challenge.",
    },
    {
      question: "Can Beer Pong variations be alcohol-free?",
      answer: "Yes. Every mode on this page is a skill challenge and does not require alcohol. Physical cups can be weighted with water or another non-alcoholic fill.",
    },
  ],
  relatedSlugs: ["rules", "aim-tips"],
};

const setup = {
  slug: "beer-pong-setup",
  sectionNumber: "05",
  title: "Beer Pong Setup — Table and Cup Arrangement",
  description: "Build a clear Beer Pong setup with a ten-cup triangle, stable table space, suitable balls and cups, safer filling choices, and easy cleanup.",
  eyebrow: "Table setup / Build the rack",
  h1: "Beer Pong Table Setup",
  directAnswer: "A common Beer Pong setup places ten cups in a tight four-row triangle at each end of a stable table, with the single front cup pointing toward the center. Use clean cups, a lightweight ball, water or another non-alcoholic fill, and enough clear space to throw safely.",
  primaryKeywords: ["beer pong table setup", "beer pong cup arrangement"],
  toc: [
    { id: "equipment", label: "Choose simple equipment" },
    { id: "cup-arrangement", label: "Arrange the ten cups" },
    { id: "table-space", label: "Prepare the table space" },
    { id: "fill-clean", label: "Fill and clean safely" },
    { id: "browser-setup", label: "Skip setup in the browser" },
  ],
  sections: [
    {
      id: "equipment",
      heading: "Choose Simple, Consistent Equipment",
      html: `
        <p>A practical Beer Pong setup needs cups of the same size, one clean lightweight ball, and a stable surface with room at both ends. Matching cups make the openings and rack shape predictable. A ball intended for tabletop play is easier to control than a heavy or irregular substitute. Keep a spare clean ball nearby if the first one reaches the floor.</p>
        <p>You do not need a particular branded table or one universal measurement. Available spaces differ, and groups often adapt. What matters is consistency: both sides should throw across the same distance, racks should sit in comparable positions, and the surface should not wobble. Mark a throwing line if the table edge is unclear. Remove fragile objects, cables, and anything that could be struck by a missed throw before placing the cups.</p>
        <aside class="guide-note"><strong>Setup priority:</strong> A stable, clear, equal playing area matters more than copying an exact party photograph.</aside>`,
    },
    {
      id: "cup-arrangement",
      heading: "Beer Pong Cup Arrangement: Build the Triangle",
      html: `
        <p>A common full rack uses ten cups in a tight four-row triangle. Place one cup at the front, two directly behind it, then three, then four. The single-cup point faces the center of the table and the four-cup base sits closer to the player defending that rack. Bring neighboring rims close together so the formation reads as one target area rather than ten scattered cups.</p>
        <figure class="cup-rack-figure">
          <div class="cup-rack" role="img" aria-label="Ten cups in four rows: one, two, three, and four">
            <span class="cup-rack__cup"></span>
            <span class="cup-rack__cup"></span>
            <span class="cup-rack__cup"></span>
            <span class="cup-rack__cup"></span>
            <span class="cup-rack__cup"></span>
            <span class="cup-rack__cup"></span>
            <span class="cup-rack__cup"></span>
            <span class="cup-rack__cup"></span>
            <span class="cup-rack__cup"></span>
            <span class="cup-rack__cup"></span>
          </div>
          <figcaption>Point the single-cup end toward the center of the table.</figcaption>
        </figure>
        <p>Mirror the arrangement at the opposite end for team play. If space or time calls for a shorter game, agree on a smaller triangle before starting. Do not remove cups from a full rack merely because placement is inconvenient; adjust both ends equally instead.</p>`,
    },
    {
      id: "table-space",
      heading: "Prepare a Stable Table and Clear Throwing Space",
      html: `
        <p>Set the table where players can stand and retrieve the ball without blocking a doorway or stepping into traffic. Check that all legs are secure and the surface is level enough that cups do not slide. Leave clear space above and beside the throwing path. A low light, hanging decoration, fan, or nearby screen can turn an ordinary miss into damage.</p>
        <p>Choose one throwing boundary and use it for both sides. The table edge can work when it is easy to see; otherwise place a removable floor marker. Decide whether leaning is allowed and whether an elbow or hand may cross the boundary. Those are house rules, but applying the same boundary to every player is essential.</p>
        <p>Keep towels within reach and place electronics away from the cups. If the surface becomes wet, pause and dry it. A slippery floor or unstable cup base is a setup problem, not an extra challenge.</p>`,
    },
    {
      id: "fill-clean",
      heading: "Use a Clean, Alcohol-Free Fill and Easy Cleanup",
      html: `
        <p>Cups need only enough weight to remain stable after nearby contact. Water is a simple choice, and another non-alcoholic fill can work when it is easy to clean. Players do not need to drink from game cups. Separate personal drinking cups from the rack so a ball that touches the table or floor never enters something a person plans to consume.</p>
        <p>Begin with clean cups and a clean ball. Replace or rinse the ball after it falls in a dirty area. Empty the rack promptly after play, wipe the table, dry any floor spills, and dispose of single-use items responsibly. Reusable cups are suitable when they can be washed completely.</p>
        <p>For younger players or mixed-age groups, present the activity plainly as a target game. Avoid drinking penalties and keep scoring tied to makes, throws, time, or accuracy. The equipment supplies weight and targets; it does not define what anyone must consume.</p>`,
    },
    {
      id: "browser-setup",
      heading: "Play Without Physical Setup in Your Browser",
      html: `
        <p>The online version removes every equipment step. Open the game, wait for the WebGL table to load, and begin with a complete ten-cup rack. The game provides the ball, cup arrangement, throwing line, physics, cup removal, and scoring. No physical table, cups, fill, download, or account is required.</p>
        <p>On desktop, make sure the game area is visible and use drag plus the power control or Space key. On mobile, rotate to landscape and leave enough screen room for a steady touch. Fullscreen can make the aiming view easier to read, but it is optional. If performance feels uneven, close demanding tabs and use a supported modern browser.</p>
        <p>The virtual rack is also a useful setup reference. Notice the one–two–three–four formation and how the front point faces the thrower. When you later arrange physical cups, reproduce that geometry while following the safer space and cleaning choices above.</p>`,
    },
  ],
  faqs: [
    {
      question: "How many cups do you need for a Beer Pong setup?",
      answer: "A common full setup uses ten cups per side. Arrange each rack in four rows containing one, two, three, and four cups.",
    },
    {
      question: "Which way should the Beer Pong triangle point?",
      answer: "The single front cup should point toward the center of the table, with the four-cup base closest to the player defending that rack.",
    },
    {
      question: "What should you put in Beer Pong cups?",
      answer: "Use water or another easy-to-clean non-alcoholic fill for weight. Keep separate clean cups for anything players intend to drink.",
    },
    {
      question: "Do you need an official Beer Pong table?",
      answer: "No. Use a stable, clear surface and the same throwing distance for both sides. Agree on the boundary before the game begins.",
    },
    {
      question: "What equipment is needed for online Beer Pong?",
      answer: "None beyond a supported browser and input device. The online game supplies the virtual table, ball, ten-cup rack, physics, and scoring.",
    },
  ],
  relatedSlugs: ["rules", "how-to-play"],
};

export const CONTENT_PAGES = [
  howToPlay,
  rules,
  aimTips,
  variations,
  setup,
];

validateContentPages(CONTENT_PAGES);
