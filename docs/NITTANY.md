# Sprout: Nittany AI Challenge prototype submission

Status: draft for Ben and Ethan to edit. Matches branch `nittany-multibank` (PR #184).

## What the challenge asks for (checked Dec 9, 2026)
- **Deadline: Friday, Dec 11, 2026, 5:00 PM ET.** Winners are announced Jan 6, 2027. Source: the official [Phase 2 page](https://nittanyai.psu.edu/programs/challenge/challenge-phases/phase-2-prototype-design-and-presentation).
- **Deliverables:** a video of up to 5 minutes showing the prototype in action, plus supporting documentation. No code is required. Same source.
- **Documentation fields and video content** come from the previous cycle's portal ([Devpost, 2026](https://nittany-ai-challenge-2026.devpost.com/)); confirm them in this cycle's portal. The fields are team name and members, plus four write-ups:
  - problem or opportunity (300 words max)
  - MVP use case (300 words max)
  - data availability (300 words max)
  - technology (350 words max)

  The video must cover the problem and why it matters, the solution, what makes it unique compared with competitors, the intent, goals, and impact, and a demo of working functionality.
- **What the video must show** (portal rules, last updated Nov 19, 2026): the problem and who it affects, how the solution uses AI, its benefits and potential impact, and "a working prototype with the AI in action".
- **Portal entry fields (this cycle, checked Dec 9):** entry title, focus area (set under Edit team), one-line summary (65 characters), demo video (YouTube link), repository link, one-page summary (link to a PDF), live site link, and four write-ups: Inspiration, What it does, How we built it, What's next. A logo and accepting the Terms are required.
- **Portal draft status (Dec 9):** title, one-line summary, repository, live site, and the four write-ups are filled in and saved as a draft. The portal says only a logo and a demo video are still needed to submit. Also open: one-page summary PDF (optional field), Terms, focus area (currently "Other"; "Education" fits). Not submitted.
- **MVP phase (starts Jan 6, 2027):** only teams that submit a prototype by Dec 11 qualify. MVP submissions need a video, a one-page doc, and code in the Nittany GitHub repo.
- **Eligibility:** current Penn State students only, and every member joins the project in the portal. Work must be "original or properly credited". External libraries, datasets, and APIs must be documented; see Credits below.

---

## Team name
Sprout

## Team members
Ben (AI, logic, and backend) and Ethan (frontend and design). Both are current Penn State students.

## Problem / opportunity (about 230 words)
College students are making their first real money decisions with the least support. The Federal Reserve's 2025 survey found that 63% of adults aged 18 to 29 say they are doing at least okay financially. That share is down 4 points since 2019, while the rate for all adults held at 73%. Students fill the gap with social media: 61% of investors aged 18 to 34 have acted on a social media personality's tip (FINRA Foundation, 2026). Many now ask AI chatbots about money, but only about 3 in 10 adults trust AI on money (Gallup and Edward Jones, 2026).

The tools built for this don't fit students. A Penn State student's money arrives as summer savings, an aid refund each semester, and help from family, not a paycheck. Bank websites start with product lists and credit scores, and each one shows only its own accounts. Comparison sites are often paid by the banks they list. A general chatbot can make up a rate or a fee.

The opportunity is a money coach that does four things:
- starts with the student's own goals
- handles irregular income correctly
- recommends real accounts from many banks
- stays fair about which bank it picks and honest about what it doesn't know

## MVP use case (about 250 words)
Maya is a Penn State sophomore who wants to study abroad in Japan next year. She has $3,000 in summer savings, a $2,000 aid refund each semester, $300 a month from family, and no credit history.

1. Maya swipes value cards and adds 3 goals to a timeline: Japan, building credit, and a home someday. Sprout's AI turns her answers into a profile ("Experience Collector") and a one-line "rich life" statement in her own words.
2. She enters her income as it actually arrives, or uploads a bank statement. The AI reads the statement and fills in the form for her to check.
3. Sprout builds her plan. Her money works out to $1,133 a month. It splits into fixed costs, a safety cushion, goals, and guilt-free spending, with the math shown. Japan is $129 a month away, and moving that from guilt-free money closes the gap.
4. Her roadmap uses real accounts from different banks:
   - PNC Virtual Wallet Student for checking. It has no monthly fee for 6 years and a branch in the HUB.
   - Ally Online Savings at 3.20% APY for her safety cushion.
   - A no-penalty CD for Japan.
   - Later, Capital One's secured card, which needs a $49 deposit.

   Each account shows its fee, its source page, the date it was verified, and the same option at other banks.
5. Maya asks Sprout, "Is there a better bank for my savings?" and "What if I add $50 to Japan?" It answers from her numbers.

## Data availability (about 230 words)
**Prototype data (in use now):**
- **Product catalog:** 75 accounts and tools from FNB, PNC, Chase, Capital One, Ally, Citizens, and PSECU. We compiled each one by hand from the bank's own public product and rate pages. Each product stores its source URL and the date we verified it. If a bank doesn't publish a rate, the app says "Check current rate with <bank>" and never estimates.
- **User data:** entered by the student or read from a document they upload. It is processed in memory, kept only in their browser session, and never stored on our servers.
- **Method reference:** budgeting ranges adapted from Ramit Sethi's *I Will Teach You to Be Rich* (2nd ed.), with credit. No book text appears in the app.
- **Test data:** two personas, plus 3,000 generated users in automated tests.

**MVP data (planned):**
- A refresh pipeline that re-fetches each source page, flags rate and fee changes, and has a person approve updates before they go live.
- More credit unions and banks near Commonwealth Campuses.
- Optional account linking through an aggregator such as Plaid, with the student's consent, in place of manual entry.

**Risk:** bank pages change, and some block automated reading. That's why every fact keeps its source link and date, and a person reviews each update.

## Technology (about 300 words)
**AI components in the prototype:**
- **Anthropic Claude Sonnet** writes the plan. It explains each recommendation against the student's own goals and compares banks in plain language. It also runs Ask Sprout, a chat with 6-turn memory that answers "why" and "what if" from the student's numbers.
- **Anthropic Claude Haiku** builds the goal profile and the rich-life statement from swipes and free text.
- **Claude document reading** turns an uploaded bank statement, pay stub, or credit report into structured numbers that pre-fill the form.

**Guardrails (what makes the AI trustworthy):**
- A deterministic TypeScript engine computes all money math, eligibility, staging, and ranking across banks. The AI only writes words.
- A server-side guard rejects any AI sentence containing a number the engine didn't produce.
- Any product outside the verified catalog is dropped.
- If the AI fails or times out, the plan still renders with template text.

**Bank-neutral ranking:** accounts are ranked by fit to the goal first. Ties go to the lower fee, then to student fit (a student account, a branch near campus), then to the higher published APY. No bank pays for placement, and every recommendation lists up to 2 options at other banks.

**Other services:**
- Next.js 16 and TypeScript
- Tailwind and shadcn/ui
- Zod validation at every boundary
- Auth0 sign-in, optional, for saving a PDF
- Vercel hosting

**Planned for the MVP:**
- An AI-assisted catalog refresh agent, with a person approving each change
- An evaluation suite that scores AI answers for accuracy and for fairness across banks
- Rate limiting on the AI routes
- Optional Plaid account linking

## What makes it unique compared with competitors
- **Bank apps and websites** show only their own products. Sprout compares 7 banks and credit unions and recommends whichever fits.
- **Comparison sites** rank by rate and are often paid per referral. Sprout ranks by fit to the student's own goals and income, and no bank pays for placement.
- **General chatbots** can invent rates and fees. Sprout's AI can only cite numbers from its engine and from verified products.
- **Budgeting apps** assume a paycheck. Sprout plans around per-semester and one-time money.

## Credits
- Sprout won HackPSU Fall 2026, where we built it in 24 hours for the FNB challenge. For this challenge we rebuilt it to compare accounts across multiple banks, with no bank favored.
- Budgeting method adapted from Ramit Sethi, *I Will Teach You to Be Rich* (2nd ed., 2019).
- Product facts come from each bank's public pages. Source links are stored per product in `src/data/catalog.json`.
- Open-source libraries: Next.js, React, Tailwind CSS, shadcn/ui, Zod, lucide-react, the Auth0 Next.js SDK, and the Anthropic SDK.
- Built with Claude Code as a coding assistant.

---

## Video script (target 4:00, limit 5:00)

| Time | Covers | On screen | Voiceover |
|---|---|---|---|
| 0:00 | Problem | Landing page | "63% of people our age say they're doing okay with money. For everyone else it's 73%. And a lot of us learn about money from TikTok." |
| 0:20 | Why it matters | Stats on screen | "Students are already asking AI about money, but most people don't trust it, and they're right: a chatbot can invent a rate." |
| 0:40 | Solution | Swipe cards, persona reveal | "Sprout starts with your life, not your credit score. Maya swipes, and Sprout sees an Experience Collector who wants to study in Japan." |
| 1:00 | Demo: AI input | Snapshot with per-semester income, then a document upload | "Maya doesn't get a paycheck. Sprout handles money the way students actually get it, and its AI can read her bank statement for her." |
| 1:30 | Demo: plan | Plan overview | "Her plan: $1,133 a month, every dollar given a job. Japan is $129 a month away, and her first step takes two minutes." |
| 2:00 | Demo: bank-neutral | Steps from PNC, FNB, and Capital One; the "Compare at other banks" list | "These are real accounts from different banks. PNC, because it's free for students and has a branch in the HUB. Capital One's secured card, because the deposit is $49. And next to every pick, the same thing at other banks." |
| 2:40 | Demo: Ask Sprout | "Is there a better bank for my savings?" | "Ask anything. Sprout answers from Maya's own numbers, and it can't make up a rate." |
| 3:05 | Unique | Re-run with opposite swipes | "Same money, different values, different plan. Bank apps show their own products, comparison sites get paid per click, and chatbots guess. Sprout does none of that." |
| 3:30 | Intent, goals, impact | Roadmap | "Our goal is that every Penn State student leaves with a plan they understand and an account that fits. Next, we're interviewing students and building an AI agent that keeps every rate current." |
| 3:55 | Close | Logo | "Sprout. Your life first, then your money." |

## Submission checklist
- [ ] Ben and Ethan both join the project in the portal. Team name: Sprout.
- [ ] Paste the four documentation sections above. Each is within its word limit.
- [ ] Merge PR #184, then record the video on the production URL. Keep it under 5 minutes.
- [ ] Upload the video and submit by **Fri Dec 11, 5:00 PM ET**.
