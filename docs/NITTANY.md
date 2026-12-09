# Sprout: Nittany AI Challenge submission draft

Status: draft for Ben and Ethan to edit. Everything below matches the code on branch `nittany-multibank` (PR #184). Stats come from `knowledge/claude/impact-stats.md`; each was checked on its source page on Oct 24, 2026.

## One-liner
Sprout is an AI money coach for college students. It starts with the life you want, then builds a plan with real accounts from 7 banks and credit unions, ranked for you and not for any bank.

## Problem
- Young adults are falling behind. 63% of adults aged 18 to 29 say they are doing at least okay financially, down 4 points since 2019. The figure for all adults is 73% (Federal Reserve SHED 2025).
- They get money advice from the wrong places. 61% of investors aged 18 to 34 have acted on a social media personality's tip. Social media users scored 42% on a knowledge quiz, but 63% rated their own knowledge highly (FINRA Foundation, 2026).
- They already ask AI about money but don't trust it. About 1 in 4 Gen Z and millennial advice-seekers have used AI, and only about 3 in 10 adults have confidence in AI on money (Gallup and Edward Jones, 2026).
- Bank websites start with credit scores and product lists. A Penn State student with no steady income, just summer savings, an aid refund, and family help, doesn't know which account fits or whether they're being sold to.

## Solution
1. **Dreams first.** Swipe value cards, place 1 to 3 goals on a timeline (for example "study abroad in Japan"), and say why each one matters.
2. **Money snapshot.** Enter income as it really arrives (per semester, one-time, monthly), or upload a bank statement or pay stub. The AI reads the document and pre-fills the form, the user reviews every field, and nothing is stored.
3. **The plan.** A spending plan with the math shown, a safety cushion, a monthly amount and date for each goal, and one step to do this week. It ends with a Now, Next, and Unlocks-later roadmap of real accounts.
4. **Bank-neutral matching.** 75 products from FNB, PNC, Chase, Capital One, Ally, Citizens, and PSECU. Every account card shows its fee, how this user avoids it, the source page, and the date it was verified. A "Compare at other banks" list sits next to each card, for example "Ally: 3.20% APY vs 0.01%".
5. **Ask Sprout.** The user can ask "Is there a better bank for my savings?" or "What if I put $50 more toward Japan?" and get an answer from their own numbers.

## Why AI is core (and why it is fenced)
The AI does work no form or rule table can do:
- It turns swipes and free-text reasons into a goal profile and a "rich life" statement in the user's own words.
- It reads uploaded statements, pay stubs, and credit reports into structured numbers.
- It explains every recommendation against this user's motivation ("Japan is $129 a month away"), and it compares banks in plain words.
- It holds a conversation with memory, answering why and what-if questions grounded in the plan.

A deterministic engine fences the AI where trust matters. Money math, eligibility, ranking, and the product list are computed. The AI cannot change a number, invent a product, or quote an unpublished rate, and a server-side guard rejects any AI sentence with a number that isn't in the facts. That design is our answer to the trust gap in the Gallup data: the AI is useful because users can check it.

## How we keep it fair
- No bank pays for placement. Accounts rank by fit, then lower fee, then student fit (a student account, a branch near campus), then higher published APY. Catalog order never favors a bank.
- Each goal's second pick prefers a different bank.
- Unpublished rates say "Check current rate with <bank>" and are never guessed.
- Example: for Maya, a Penn State student, the plan picks PNC Virtual Wallet Student for checking (no fee for 6 years, HUB branch), Ally Online Savings (3.20% APY) for her safety cushion, Ally's No Penalty CD (2.90%) for her Japan fund, and Capital One Platinum Secured (a $49 deposit) to start building credit once she has 1 month of costs saved.

## Tech
Next.js 16 and TypeScript on Vercel, with the Anthropic API (Claude Sonnet for plans and chat, Claude Haiku for the profile). Data is validated with Zod at every boundary. Sign-in uses Auth0. No database: the plan lives in the browser session. Automated checks run 3,000 simulated users through the engine, along with golden tests for two personas.

## What's next
- Customer discovery with 15 to 20 Penn State students. Questions: which banks they use, what made them choose, and whether the cross-bank comparison changes their pick.
- A script that re-verifies the catalog: it re-fetches each source page and flags changed rates for a human to approve.
- More credit unions and local banks near other Commonwealth Campuses.
- A partnership path with Penn State student services, to be explored.

## Team
Ben (logic, AI, and backend) and Ethan (frontend and design). Sprout started at HackPSU Fall 2026, where it won the FNB challenge. For Nittany AI we rebuilt it to be bank-neutral.

---

## Video script (target 3:00)

| Time | On screen | Voiceover |
|---|---|---|
| 0:00 | Landing page | "63% of people our age say they're doing okay with money. For everyone else it's 73%. And most of us learn about money from TikTok." |
| 0:15 | Swipe cards, persona reveal | "Sprout starts with your life, not your credit score. Maya swipes, and Sprout sees an Experience Collector who wants to study abroad in Japan." |
| 0:35 | Snapshot with per-semester income, document upload | "Maya has no paycheck. She has summer savings, an aid refund, and help from family. Sprout handles money the way students actually get it, and it can read her bank statement for her." |
| 1:00 | Plan overview | "Here's her plan: $1,133 a month, every dollar given a job, and Japan is $129 a month away. Step one takes two minutes." |
| 1:25 | Steps 2 to 4: PNC, FNB, Capital One | "These are real accounts from real banks. PNC for checking, because it's free for students and has a branch in the HUB. A secured card from Capital One, because its deposit is $49, not $500." |
| 1:50 | Roadmap, a card's "Compare at other banks" list | "Every card shows its fee, its source page, and the date we checked it. Next to each one: the same job at other banks. No bank pays to be here." |
| 2:15 | Ask Sprout: "Is there a better bank for my savings?" | "Ask Sprout anything. It answers from Maya's own numbers, and it can't invent a rate." |
| 2:35 | Re-run with opposite swipes | "Same money, different values: a different plan. That's the AI doing the personal part, and the engine keeping it honest." |
| 2:50 | Logo | "Sprout. Your life first, then your money." |

## Submission checklist
- [ ] Confirm the 2026-27 prototype requirements and deadline on nittanyai.psu.edu (we could only find the 2025-26 page).
- [ ] Merge PR #184 after checking the Vercel preview. Test the live AI: generate a plan, then ask a bank-comparison question.
- [ ] Record the video (about 3 minutes) from the production URL.
- [ ] Paste this write-up into the submission form. Add the repo and live links.
- [ ] Both team members listed, and both are current Penn State students.
