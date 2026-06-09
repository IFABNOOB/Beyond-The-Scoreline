# Implementation Roadmap

## Phase 1: MVP

### 1. Foundation

- Create Next.js, TypeScript, Tailwind, local-first structure
- Add project documentation and optional future database schema
- Add seed data from the channel content pillars
- Build a local storage state layer

### 2. Core Workspace

- Build responsive app shell
- Add search and filters
- Add idea creation
- Add idea status updates
- Add research notes and source tracking
- Add production pipeline overview
- Add JSON backup and restore controls

### 3. Creator Generators

- Add script generator for 8-12 minute videos
- Add 20-option title generator
- Add thumbnail concept generator
- Save generated outputs to the selected idea

### 4. Analytics

- Remove fake demo analytics
- Add optional Google OAuth connection
- Store OAuth tokens in ignored encrypted local files
- Fetch channel statistics from YouTube Data API v3
- Fetch video performance from YouTube Analytics API
- Add manual analytics fallback when YouTube is not connected
- Match synced YouTube uploads to local ideas
- Add subscribers, views, best/latest video, average CTR, watch duration, views over time, and content pillar performance

### 5. Local Data Reliability

- Autosave workspace changes to browser localStorage
- Export the full workspace as a versioned JSON backup
- Restore the full workspace from a JSON backup
- Keep OAuth tokens out of JSON backups
- Keep Supabase code isolated for future sync work

### 6. Optional Cloud Track

- Run schema in Supabase
- Add a feature flag before replacing local reads/writes with Supabase queries
- Add auth and user profile setup
- Keep local-only mode as the default for personal use
- Auto-seed starter video ideas for a new confirmed user

### 7. Deployment

- Keep local GitHub portfolio usage as the default
- Configure Vercel project only when public deployment is needed
- Add environment variables only for optional YouTube sync or optional Supabase sync
- Run production smoke test

## Phase 2: Workflow Expansion

- Research database with sources and notes
- AI-backed script drafts and title scoring
- Editorial calendar
- Script version history
- Thumbnail asset upload through Supabase Storage
- Collaboration and reviewer comments

## Phase 3: Creator Intelligence

- Topic trend scoring
- Competitor channel tracking
- Retention pattern analysis
- Automated weekly content report
- Title and thumbnail A/B planning
- Publishing cadence recommendations
