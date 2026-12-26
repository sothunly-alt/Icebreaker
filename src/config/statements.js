// Each player gets 8 statements at random from this list.
// Add, remove, or reword lines here.

export const SHEET_SIZE = 8;

export const STATEMENT_POOL = [
  // Started
  "Started a project this year",
  "Made something they're proud of",
  "Launched something real people used",
  "Built something with AI",
  "Earned their first money from their own work",
  "Joined or started a team",
  "Has a side project nobody here knows about",
  "Helped someone else build their idea",
  "Made content and posted it publicly",
  "Finished something they'd put off for ages",

  // Broke
  "Tried something that totally failed",
  "Broke something right before a deadline",
  "Quit a project halfway",
  "Had an idea nobody liked",
  "Missed a big opportunity",
  "Said yes to way too much",
  "Lost important work because they didn't save it",
  "Completely changed their plan mid-year",
  "Got rejected and tried again",
  "Stayed up all night fixing something",

  // Learned
  "Learned a new skill",
  "Changed their mind about something big",
  "Got advice that really stuck",
  "Learned something from a failure",
  "Used a new tool they can't live without now",
  "Spoke in public for the first time",
  "Got help from someone unexpected",
  "Did something that scared them",
  "Has a 2027 goal they're excited about",
  "Is looking for a teammate or partner",
];

export const MINUTES = 12;
export const MAX_LINES_PER_PERSON = 2;

export function pickStatements(count = SHEET_SIZE, pool = STATEMENT_POOL) {
  const copy = pool.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}
