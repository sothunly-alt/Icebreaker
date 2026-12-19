// Each card draws 16 statements at random from this list.
// Add, remove, or reword lines here. Keep the groups if you want them easy to scan.

export const CARD_SIZE = 16;

export const STATEMENT_POOL = [
  // Tech
  "Has built a website or mobile app.",
  "Has written their first line of code.",
  "Has fixed a bug that took more than a day.",
  "Uses more than 3 apps to organize their work or life.",
  "Has used a no-code tool to build something.",
  "Has bought something online from a Cambodian shop or app.",
  "Has taken an online course in tech or coding.",
  "Has a side project sitting unfinished on their laptop.",
  "Has used ABA, Wing or another app to pay for something today.",
  "Has taught someone else how to use a tech tool.",

  // AI
  "Uses AI more often than Google.",
  "Uses AI tools every day.",
  "Has argued with AI.",
  "Has asked AI a question they were too embarrassed to ask a person.",
  "Has used AI to learn a completely new skill.",
  "Has used AI to create an image, video or design.",
  "Has seen AI give a completely wrong answer.",
  "Has wondered if AI will replace part of their future job.",
  "Has built something with AI, like a bot or an automation.",
  "Has used AI to help write a message in Khmer.",

  // Startup
  "Has worked in a startup team.",
  "Has a startup idea they want to launch.",
  "Has pitched an idea to other people.",
  "Has attended a hackathon or startup event.",
  "Has a cofounder or business partner.",
  "Has started something with no budget.",
  "Has built a digital product.",
  "Has talked to a customer to test an idea.",
  "Has changed their idea after getting feedback.",
  "Follows at least one startup founder online.",

  // Entrepreneur
  "Has started a business before.",
  "Has failed at a business or project.",
  "Has a project idea they are afraid to start.",
  "Has turned a personal problem into a business idea.",
  "Has quit a project and later restarted it.",
  "Has a role model entrepreneur from Cambodia.",

  // Community
  "Is meeting this group for the first time.",
  "Wants to build a tech startup in Cambodia.",
  "Believes technology can solve a problem in Cambodia.",
  "Has joined a community, club or group to learn something.",
  "Has helped a friend with their project or idea.",
  "Has met a mentor who changed their thinking.",
  "Has organized an event, big or small.",
  "Has learned something valuable from someone in a community group.",
  "Has been a part of charity.",
];

export function pickStatements(count = CARD_SIZE, pool = STATEMENT_POOL) {
  const copy = pool.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}
