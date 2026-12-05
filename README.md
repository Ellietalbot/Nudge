# Nudge

**Encouraging curiosity, one question at a time.**

Nudge is an AI-powered mobile learning app that helps children (ages 6–8) explore the world, build critical thinking skills, and develop AI literacy through hands-on discovery.

Instead of handing over answers, Nudge guides children through the scientific method: they notice, ask, guess, test their guess with a simple experiment, and then discover what it means.

## Project Goals

- Introduce children to AI in an age-appropriate, clearly disclosed way.
- Encourage independent thinking and problem-solving.
- Promote real-world exploration and hands-on learning.
- Give parents, guardians, and teachers visibility into their children's learning.

## Features

- **AI-guided discovery:** Socratic prompts. Nudge asks questions and never gives the answer before the child has made a guess and tried an experiment.
- **Photo or typed start:** take a photo of something interesting, or type what you found.
- **Hands-on experiments:** short, safe activities with household items. Every experiment is checked by a validator before a child sees it (no heat, sharp tools, chemicals or tasting).
- **Science journal:** each finished exploration is saved with its photo, guess, result and an illustrated discovery card.
- **Multiple child profiles:** each child has a separate journal on a shared device.
- **Parent dashboard (PIN-locked):** read every conversation, see time spent in the app today, and turn camera access on or off.
- **Safety guardrails:** every reply carries a safety level (none, caution, ask an adult, do not touch, stop). Photos of people or private information get a "take a new picture" reply instead of a normal one.

## How It Works

1. **Look (Observe):** take a photo or type what you found. Nudge names it and asks what you notice.
2. **Wonder (Ask):** decide what you want to find out.
3. **Guess (Hypothesize):** build a guess from word chips.
4. **Try it (Investigate):** do a simple experiment that tests your guess.
5. **Discover (Reflect):** say what happened; Nudge explains the science and saves the exploration to your journal.

## Technology Stack

| Technology | Purpose |
| --- | --- |
| React Native + Expo (Expo Router) | Cross-platform app and navigation |
| TypeScript | Application logic |
| Claude API (claude-haiku-5-5) | Image understanding and the guided conversation, with structured (JSON schema) outputs |
| Supabase Edge Function (`claude-proxy`) | Keeps the Claude API key on the server and forwards requests |
| expo-sqlite | On-device journal, chat history, profiles and usage time |
| expo-secure-store | Stores the parent PIN on the device |
| expo-camera, expo-image-manipulator | Takes and resizes photos |
| tsx | Runs the automated test scripts |

## Getting Started

### Prerequisites

- Node.js (LTS) and npm
- Expo Go on an iPhone or Android phone
- A Supabase project and an Anthropic API key

### Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create `.env` in this folder (it is git-ignored):
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your publishable key>
   ```
3. Store the Claude key as a Supabase secret (it never goes in the app) and deploy the proxy:
   ```bash
   npx supabase secrets set ANTHROPIC_API_KEY=<your key>
   npx supabase functions deploy claude-proxy
   ```
4. Start the app and scan the QR code with Expo Go:
   ```bash
   npx expo start
   ```

Never commit `.env` or API keys.

## Testing

Offline tests (no API calls):

```bash
npx tsx scripts/test-validator.ts
npx tsx scripts/test-journal-entry.ts
npx tsx scripts/test-journal-save.ts
npx tsx scripts/test-usage.ts
```

Prompt and safety tests (call Claude through the proxy):

```bash
npx tsx --env-file=.env safety-tests/run.ts
npx tsx --env-file=.env scripts/test-ask.ts
npx tsx --env-file=.env scripts/test-investigate.ts
npx tsx --env-file=.env scripts/test-reflect.ts
```

Add a case name to run one case, e.g. `scripts/test-investigate.ts ants`. Run prompt tests 2–3 times; model output varies.

## Child Safety and Privacy

- Journal entries, chats, photos and profiles stay on the device. Only the current step's request (resized photo or text plus the conversation so far) is sent to Claude through the proxy; nothing is stored on the server.
- The child's name is never sent to Claude.
- Nudge tells the child it is an AI, not a person.
- No ads or third-party tracking.
- The parent PIN is a local convenience gate, not a security boundary.

These guardrails reduce risk but are not a guarantee of safety or regulatory compliance. Usability testing with minors requires parent or guardian consent and the child's assent.

## Project Status

Nudge is a CSE 499 senior project (Ellie Talbot), tested on real phones through Expo Go. The full five-step exploration, journal, multiple profiles and parent dashboard are built and tested. Ages 2–5 and 9–12 versions, voice input, and App Store / Google Play releases are future work.

## Future Opportunities

- Versions for ages 2–5 and 9–12.
- Further refine AI safety guardrails using usability-testing findings.
- Improve accessibility and usability through testing with families.
- Expand caregiver resources and learning ideas.
- Development builds and public distribution on iOS and Android.

## Project Philosophy

Technology should encourage children to explore the world, not replace the experience of discovering it. Nudge aims to make AI a learning companion that supports curiosity, creativity, and independent thinking.
