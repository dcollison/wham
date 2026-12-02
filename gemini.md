# ⚡ Wham – Developer & Agent Guide (gemini.md)

This document is the primary technical context and operational guide for Google Antigravity / Gemini agents and human contributors working on the **Wham** codebase.

---

## 1. Project Overview

- **Name**: Wham (⚡)
- **Purpose**: Fast, tactile, mobile-first bouldering tracker designed for a private friend group (**Alex, Dale, Taiye, and Euan**).
- **Hosting**: 100% static hosting on **GitHub Pages** (via GitHub Actions CI/CD) with zero custom backend servers.
- **Backend & Database**: **Supabase** (PostgreSQL with Row Level Security, Realtime, and Storage bucket for climb photos).
- **Offline / Zero-Config**: Complete offline fallback store seeded from localStorage and embedded mock data. The app is fully operational even without Supabase credentials configured.

---

## 2. Tech Stack & Environment

| Layer | Technologies |
| :--- | :--- |
| **Framework** | React 18, TypeScript, Vite 6 |
| **Styling** | Tailwind CSS 3, Custom CSS Variables |
| **Icons** | Lucide React |
| **Effects** | Canvas Confetti (flashes) |
| **Database** | Supabase (PostgreSQL 15+) |
| **Routing** | Client-side Hash Router (`#/boulders`, `#/feed`, `#/stats`, `#/settings`) for 404-free GitHub Pages hosting |

> [!IMPORTANT]
> **Windows Environment Command Guideline**:
> When running CLI commands in PowerShell on Windows, execution policies may block direct `npm` or `npx` invocations. Always invoke commands via `cmd.exe /c`:
> ```bash
> cmd.exe /c npm run dev
> cmd.exe /c npm run build
> ```

---

## 3. Design System & Typography

### Font Pairing
The app uses a distinctive editorial/utilitarian typography pairing:
1. **Space Mono** (`font-heading`, `font-mono`):
   - Used for **all headings** (`h1`, `h2`, `h3`, `h4`, `h5`, `h6`).
   - Used for **brand marks** (`Wham.`), banner titles, and modal headers.
   - Used for **grades** (`V4`, `6A+`), boulder position tags (`#12`), attempt counts (`2t`), leaderboard points (`1,250 pts`), and KPI numbers.
   - Gives the app an authentic climbing guidebook / field notebook aesthetic.
2. **Plus Jakarta Sans** (`font-sans`):
   - Default body typeface for all smaller text, paragraphs, climber names, notes, buttons, drop-downs, and tooltips.
   - Provides clean geometric apertures and high legibility on mobile screens.

### Color Palette & Dark Theme
- **Base Background**: `slate-950` (`#0b0f19` / `#020617`)
- **Cards & Surfaces**: `slate-900` (`#0f172a`), `slate-850`, `slate-800`
- **Borders**: `slate-800`, `slate-700/60`
- **Brand Accent**: Amber (`amber-400` / `#fbbf24`, `amber-500` / `#f59e0b`)
- **Status Colors**:
  - ⚡ **Flash**: Amber (`amber-400`)
  - ✅ **Sent**: Emerald (`emerald-400`)
  - ⏳ **Project / Attempt**: Blue (`blue-400`)
  - ⚪ **Untried**: Slate (`slate-400`)

### Hold Color Definitions (`src/types/index.ts`)
Hold colors are tuned for high contrast against dark backgrounds:
- **Red**: `#DC2626` (crisp crimson red, avoids pinkish tones)
- **Green**: `#16A34A` (pure grass/emerald green, avoids blueish/teal tones)
- **Bee**: `#DDA82B` split into **one yellow area and one black area** (half-and-half dual tone, no stripes) to immediately differentiate from pure Yellow holds.
- **Black, White, Yellow, Blue, Purple, Orange, Pink**: Defined in `HOLD_COLORS` with dedicated card styles, swatches, and badge gradients.

### Design Principles
- **No AI boilerplate looks**: Avoid generic hyper-saturated purple/cyan gradients and overuse of emojis. Use functional icons from `lucide-react`.
- **Chalky & Fast**: Inputs, chips, and stepper buttons must be large enough for quick mobile taps with chalk on climbers' hands.
- **Card Density**: Boulder cards are compact ticklist items. Beta notes are hidden on the main cards and viewable in the Boulder Detail modal.

---

## 4. Key Architectural Concepts & Mechanics

### 4.1 Clockwise Spatial Wall Sequence
- Boulders within each gym area are sequenced in clockwise order around the wall.
- Each climb has a `position_order` float:
  - **Sequential insertion**: `position_order = N`
  - **Midpoint insertion** ("Insert Boulder Adjacent"): When inserting a problem between boulder $A$ and boulder $B$, the new climb's position order is calculated as:
    $$\text{position\_order} = \frac{\text{order}_A + \text{order}_B}{2}$$
    This keeps clockwise ordering intact without re-indexing the entire area.
- **Adjacent Indicators**: Boulder cards display `← [Hold Grade] • [Hold Grade] →` to help climbers navigate the physical wall.

### 4.2 Dynamic Hold Colour Circuits
- Instead of rigid or outdated London circuit tables, circuits are **computed dynamically from active gym boulders**.
- Boulders are grouped by `hold_colour`. The system calculates:
  - Total active climbs in the circuit
  - Dynamic grade range (e.g. `V1 – V3`) derived from min/max grades of active problems
  - Group and climber send completion percentages
  - Automatically updates whenever boulders are added or archived.

### 4.3 Redpoint Gym Comp Scoring & Monthly Competitions
- **Monthly Competitions**:
  - Automatically resets on the 1st of every calendar month at midnight with zero cron jobs or manual database resets needed.
  - Dynamically time-windows attempts by calendar month (`logged_at` timestamps).
  - Climbers can navigate past monthly competitions via the month stepper/selector to inspect historic podiums and scorecards.
  - Features a **Hall of Fame** tracking monthly champions and total tops across all past months.
  - Climbers can toggle between **Monthly Comp** and **Active Wall Set** (all problems currently physically on the wall).
- **Scoring Scale**:
  - Base points scale with grade: `VB` (50 pts), `V0` (100 pts), `V1` (200 pts) ... `V10+` (1200 pts).
  - **Flash Bonus**: $+25\%$ bonus points on first-try sends (`base * 1.25`).
  - Tie-breakers: 1st Total Points $\rightarrow$ 2nd Tops Count $\rightarrow$ 3rd Flashes Count $\rightarrow$ 4th Fewest Attempts on Tops.
- Real-time standings appear on the Gym Comp Banner (with days remaining in month) and full modal leaderboard.

### 4.4 Shared Device / Crew Logging
- Climbers frequently share a single phone at the gym.
- Users can log sends, flashes, and attempts on behalf of other crew members directly via:
  - Climber avatar chips on each card.
  - The Quick Log modal climber selector.
- Row Level Security (RLS) on `public.attempts` allows authenticated users to insert/update attempts for any crew profile.

### 4.5 Client-Side Canvas Image Compression
- Climb photos captured at the gym are compressed client-side before upload:
  - Maximum dimension: 1200px (width or height).
  - Format: JPEG, quality 0.75.
  - Handled in `src/lib/imageCompressor.ts`.
  - Ensures snappy uploads over weak gym Wi-Fi/cellular and conserves Supabase Storage bandwidth.

---

## 5. Repository Structure

```
wham-app/
├── .github/workflows/deploy.yml  # GitHub Pages CI/CD workflow
├── index.html                    # Google Fonts (Space Mono, Plus Jakarta Sans) & viewport setup
├── package.json                  # Dependencies and scripts
├── tailwind.config.js            # Custom colors, fonts (sans, mono, heading, display)
├── tsconfig.json                 # TypeScript compiler configuration
├── vite.config.ts                # Vite build config with node_modules vendor chunk splitting
├── supabase_schema.sql           # Canonical Supabase PostgreSQL schema & RLS policies
├── seed.sql                      # Seed data for gyms, areas, climbers, and initial problems
├── scripts/
│   ├── test-elo-demarcations.ts  # ELO, pyramid depth, Peak Elo, stats & domain unit tests
│   └── test-winter-series.ts     # Winter Series, Comp Wall & Monthly Comp scoring tests
└── src/
    ├── main.tsx                  # App entry point
    ├── App.tsx                   # Slim root shell, lazy views/modals, passcode gate
    ├── index.css                 # Typography, dark theme variables, reduced-motion & touch CSS
    ├── types/
    │   └── index.ts              # Interfaces (Boulder, Attempt, Profile, Gym), HOLD_COLORS & guards
    ├── hooks/
    │   └── useHashRoute.ts       # Hash routing (#/boulders, #/feed, #/stats, #/settings)
    ├── context/
    │   ├── AuthContext.tsx       # Split AuthState / AuthActions providers & climbersById Map
    │   ├── auth/                 # types, profileHelpers, useAuthSync, useAuthActions
    │   ├── GymContext.tsx        # Split GymData / GymIndexes (O(1) Maps) / GymActions providers
    │   └── gym/                  # types, indexes, hydration (lazy seedData), pendingQueue,
    │                             # realtimeChannel, realtimeSync, confetti (lazy),
    │                             # useBoulderActions, useAttemptActions, useAreaActions,
    │                             # useReviewActions, useBackupActions, useFeatureRequestActions
    ├── lib/
    │   ├── supabase.ts           # Supabase client initialization & storage uploads
    │   ├── storage.ts            # Quota/SSR-safe localStorage helpers & keys
    │   ├── backup.ts             # Backup export/validation & local/cloud snapshot helpers
    │   ├── imageCompressor.ts    # Canvas-based client photo compressor (1200px JPEG 0.75)
    │   ├── domainUtils.ts        # Shared O(1) grade, status, month-window & Map helpers
    │   ├── compScoring.ts        # Monthly Comp & Hall of Fame leaderboard engine
    │   ├── compWallScoring.ts    # Regular Comp Wall (10/7/4) scoring engine
    │   ├── winterSeries.ts       # Winter Series rounds, pre-populated boulders & re-exports
    │   ├── winterSeriesScoring.ts# Winter Series (3/2/1/0 + Zone) scoring engine
    │   ├── ratingEngine.ts       # 60-day Elo & Peak Elo rating engine
    │   ├── eloDemarcations.ts    # Elo demarcation tiers & pyramid volume rules
    │   ├── statsEngine.ts        # Personal & group stats, circuits & accolades engine
    │   ├── reviews.ts            # 3-tier climb quality & grade consensus analytics
    │   ├── resetStatus.ts        # Wall reset age calculation & batch area map
    │   ├── defaultProfiles.ts    # Lightweight static crew fallback profiles
    │   ├── seedData.ts           # Lazy-loaded offline/demo dataset (separate chunk)
    │   └── mockData.ts           # Re-export shim for scripts/seed.ts
    └── components/
        ├── Header.tsx            # Gym switcher, area selector, brand wordmark, quick actions
        ├── Navigation.tsx        # Bottom tab bar (Boulders, Feed, Stats, Settings)
        ├── ClimberAvatar.tsx     # Memoized climber avatar with custom icons & accent colors
        ├── WhamLogo.tsx          # Brand wordmark & badge
        ├── PasscodeGate.tsx      # Crew passcode gate & hook
        ├── ErrorBoundary.tsx     # Crash recovery boundary preserving local snapshots
        ├── ui/                   # ModalShell (stack-aware, scroll-locked), LoadingFallback,
        │                         # WelcomeClimberModal
        ├── boulders/
        │   ├── BouldersView.tsx          # Main clockwise ticklist view & filter state
        │   ├── BoulderCard.tsx           # Memoized compact clockwise ticklist card
        │   ├── BoulderFilters.tsx        # Filter orchestrator (delegates to filters/)
        │   ├── BoulderDetailModal.tsx    # Full climb details, edit, reviews & beta thread
        │   ├── QuickLogModal.tsx         # 1–2 tap chalky-hand flash/sent/project logger
        │   ├── AddBoulderModal.tsx       # Single boulder entry with photo upload
        │   ├── BulkAddBouldersModal.tsx  # Multi-climb bulk logger for wall resets
        │   ├── AreaResetModal.tsx        # Archive entire sector confirmation
        │   ├── AreaPhotoBanner.tsx       # Collapsible wall overview photo banner
        │   ├── AreaPhotoModal.tsx        # Wall photo viewer/uploader modal
        │   ├── PhotoLightboxModal.tsx    # Fullscreen zoomable photo lightbox
        │   ├── CompWallBanner.tsx        # Comp wall sector leaderboard banner
        │   ├── BoulderReviewPicker.tsx   # Climb quality & grade opinion picker
        │   ├── HoldBadge.tsx             # Memoized high-contrast hold & grade pill
        │   ├── HoldSwatch.tsx            # Memoized hold color swatch (incl. Bee dual-tone)
        │   ├── ClimberStatusPills.tsx    # Memoized O(1) crew status chips
        │   ├── filters/                  # StatusAndGradeBar, ActiveFilterChips, FilterSheetModal,
        │   │                             # GradeRangeFilter, HoldColorFilter, types
        │   ├── list/                     # BoulderQuickActions
        │   └── modals/                   # Shared (HoldColorPicker, GradePicker, PhotoUploadField,
        │                                 # BoulderNavStepper), Detail/*, QuickLog/*, Bulk/*
        ├── feed/
        │   ├── CrewFeedView.tsx          # Dual-tab view: Recent Sends & Beta Discussion
        │   ├── RecentSendsFeed.tsx       # Paginated chronological send stream
        │   └── SendFeedItemCard.tsx      # Memoized send item card
        ├── beta/
        │   ├── BetaDiscussionView.tsx    # Paginated gym beta comments feed
        │   └── BetaCommentCard.tsx       # Memoized beta comment card
        ├── leaderboard/
        │   ├── CompLeaderboard.tsx       # Leaderboard shell (Monthly Comp & Winter Series)
        │   ├── MonthlyCompView.tsx       # Monthly Comp & Active Wall Set standings
        │   ├── WinterSeriesView.tsx      # Winter Series orchestrator + round/overall subviews
        │   └── ...                       # LeaderboardPodium, StandingRow, MonthSelector,
        │                                 # HallOfFameSection, ScoringRulesModal, Winter* views
        ├── stats/
        │   ├── StatsDashboard.tsx        # Personal & group analytics shell
        │   ├── StatsOverview.tsx         # Section orchestrator for analytics & charts
        │   ├── StatsEloCard.tsx          # Climber Elo card orchestrator
        │   ├── selectors.ts              # Memoized pure O(A+B) stats/chart selectors
        │   └── ...                       # StatsScopeBar, KpiStrip, Elo*, GradePyramidSection,
        │                                 # GradeConversionSection, ProgressTimeline*,
        │                                 # GymCoverageSection, ReviewAnalyticsSection, AccoladesSection
        └── settings/
            ├── CircleView.tsx            # Crew settings, backups, storage & roadmap shell
            ├── CrewSettingsTab.tsx       # Roster, profile editor, add climber & sync card
            ├── BackupsSettingsTab.tsx    # Safe export vs. confirmed destructive restore & snapshots
            ├── PhotoStorageManager.tsx   # Storage quota, asset list & safe orphan pruning
            ├── RoadmapTab.tsx            # Feature requests & voting
            ├── FeatureRequestModal.tsx   # ModalShell-backed feature idea submission
            └── ConfirmDialog.tsx         # Reusable ModalShell confirmation dialog
```

---

## 6. Database Reference (Supabase)

### Tables
1. **`public.profiles`**:
   - `id` (UUID, PK, references `auth.users`)
   - `display_name` (TEXT)
   - `avatar_url` (TEXT)
   - `avatar_icon` (TEXT) - e.g. `'flame'`, `'zap'`, `'target'`, `'crown'`
   - `accent_color` (TEXT) - e.g. `'#F59E0B'`, `'#3B82F6'`, `'#EC4899'`
2. **`public.gyms`**:
   - `id` (UUID, PK), `name` (TEXT), `location` (TEXT)
3. **`public.gym_areas`**:
   - `id` (UUID, PK), `gym_id` (UUID), `name` (TEXT), `sort_order` (INT), `image_url` (TEXT)
4. **`public.boulders`**:
   - `id` (UUID, PK), `area_id` (UUID), `hold_colour` (TEXT), `grade` (TEXT)
   - `position_order` (DOUBLE PRECISION), `notes` (TEXT), `image_url` (TEXT)
   - `is_archived` (BOOLEAN), `date_added` (DATE)
5. **`public.attempts`**:
   - `id` (UUID, PK), `boulder_id` (UUID), `user_id` (UUID)
   - `status` (`'untried'` | `'attempted'` | `'sent'` | `'flashed'`)
   - `attempt_count` (INT), `logged_at` (TIMESTAMPTZ)
6. **`public.comments`**:
   - `id` (UUID, PK), `boulder_id` (UUID), `user_id` (UUID)
   - `content` (TEXT), `created_at` (TIMESTAMPTZ)
7. **`public.send_props`**:
   - `id` (UUID, PK), `attempt_id` (UUID, FK attempts), `user_id` (UUID, FK profiles)
   - `created_at` (TIMESTAMPTZ)
   - Unique constraint on `(attempt_id, user_id)`
8. **`public.boulder_reviews`**:
   - `id` (UUID, PK), `boulder_id` (UUID, FK boulders), `user_id` (UUID, FK profiles)
   - `rating` (`'good'` | `'ok'` | `'rough'`)
   - `grade_opinion` (`'soft'` | `'fair'` | `'hard'`)
   - `comment` (TEXT), `created_at` (TIMESTAMPTZ), `updated_at` (TIMESTAMPTZ)
   - Unique constraint on `(boulder_id, user_id)`
9. **`public.safety_snapshots`**:
   - `id` (TEXT, PK), `created_at` (TIMESTAMPTZ), `user_id` (UUID, FK profiles)
   - `boulder_count` (INT), `attempt_count` (INT), `climber_count` (INT)
   - `reason` (TEXT), `data` (JSONB)
   - Backups and rollback safety nets synced across all crew devices in realtime

### Idempotent Schema Migration
If provisioning a new Supabase environment or verifying database integrity:
```sql
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS accent_color TEXT,
  ADD COLUMN IF NOT EXISTS avatar_icon TEXT;

-- Drop foreign key constraint to auth.users if present for shared crew profiles
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;

-- Enable Realtime replication for profiles
ALTER TABLE public.profiles REPLICA IDENTITY FULL;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
      AND schemaname = 'public' 
      AND tablename = 'profiles'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
  END IF;
END $$;

-- Comp wall columns migration
ALTER TABLE public.gym_areas ADD COLUMN IF NOT EXISTS is_comp_wall BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.boulders ADD COLUMN IF NOT EXISTS is_comp BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.boulders ADD COLUMN IF NOT EXISTS comp_number INT;
CREATE INDEX IF NOT EXISTS idx_boulders_comp_number ON public.boulders(area_id, comp_number) WHERE is_comp = true;

-- Send Props table for cross-device reaction sync
CREATE TABLE IF NOT EXISTS public.send_props (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attempt_id UUID NOT NULL REFERENCES public.attempts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT unique_attempt_user_prop UNIQUE (attempt_id, user_id)
);

ALTER TABLE public.send_props ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.send_props REPLICA IDENTITY FULL;

CREATE INDEX IF NOT EXISTS idx_send_props_attempt ON public.send_props(attempt_id);
CREATE INDEX IF NOT EXISTS idx_send_props_user ON public.send_props(user_id);

DROP POLICY IF EXISTS "Public can view all props" ON public.send_props;
DROP POLICY IF EXISTS "Public can insert props" ON public.send_props;
DROP POLICY IF EXISTS "Public can delete props" ON public.send_props;

CREATE POLICY "Public can view all props" ON public.send_props FOR SELECT TO public USING (true);
CREATE POLICY "Public can insert props" ON public.send_props FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Public can delete props" ON public.send_props FOR DELETE TO public USING (true);

-- Boulder Reviews table for 3-tier quality reviews and grade consensus
CREATE TABLE IF NOT EXISTS public.boulder_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    boulder_id UUID NOT NULL REFERENCES public.boulders(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    rating TEXT CHECK (rating IN ('good', 'ok', 'rough', 'love', 'like', 'meh', 'dislike')),
    grade_opinion TEXT CHECK (grade_opinion IN ('soft', 'fair', 'hard', 'sandbagged')),
    comment TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ,
    CONSTRAINT unique_boulder_user_review UNIQUE (boulder_id, user_id)
);

ALTER TABLE public.boulder_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boulder_reviews REPLICA IDENTITY FULL;

CREATE INDEX IF NOT EXISTS idx_boulder_reviews_boulder ON public.boulder_reviews(boulder_id);
CREATE INDEX IF NOT EXISTS idx_boulder_reviews_user ON public.boulder_reviews(user_id);

DROP POLICY IF EXISTS "Public can view boulder reviews" ON public.boulder_reviews;
DROP POLICY IF EXISTS "Public can insert boulder reviews" ON public.boulder_reviews;
DROP POLICY IF EXISTS "Public can update boulder reviews" ON public.boulder_reviews;
DROP POLICY IF EXISTS "Public can delete boulder reviews" ON public.boulder_reviews;

CREATE POLICY "Public can view boulder reviews" ON public.boulder_reviews FOR SELECT TO public USING (true);
CREATE POLICY "Public can insert boulder reviews" ON public.boulder_reviews FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Public can update boulder reviews" ON public.boulder_reviews FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Public can delete boulder reviews" ON public.boulder_reviews FOR DELETE TO public USING (true);

-- Drop legacy restrictive authenticated-only policies
DROP POLICY IF EXISTS "Users can insert their own attempts" ON public.attempts;
DROP POLICY IF EXISTS "Users can update their own attempts" ON public.attempts;
DROP POLICY IF EXISTS "Users can delete their own attempts" ON public.attempts;
DROP POLICY IF EXISTS "Authenticated users can view all attempts" ON public.attempts;
DROP POLICY IF EXISTS "Authenticated users can insert attempts" ON public.attempts;
DROP POLICY IF EXISTS "Authenticated users can update attempts" ON public.attempts;
DROP POLICY IF EXISTS "Authenticated users can delete attempts" ON public.attempts;

-- Enable public policies for zero-friction crew sync across shared and personal devices
CREATE POLICY "Public can view all attempts"
    ON public.attempts FOR SELECT TO public USING (true);

CREATE POLICY "Public can insert attempts"
    ON public.attempts FOR INSERT TO public WITH CHECK (true);

CREATE POLICY "Public can update attempts"
    ON public.attempts FOR UPDATE TO public USING (true);

CREATE POLICY "Public can delete attempts"
    ON public.attempts FOR DELETE TO public USING (true);

-- Ensure public profile updates work seamlessly without individual auth
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Public can update profiles" ON public.profiles;
CREATE POLICY "Public can update profiles" ON public.profiles FOR UPDATE TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Public can insert profiles" ON public.profiles;
CREATE POLICY "Public can insert profiles" ON public.profiles FOR INSERT TO public WITH CHECK (true);

DROP POLICY IF EXISTS "Public can delete profiles" ON public.profiles;
CREATE POLICY "Public can delete profiles" ON public.profiles FOR DELETE TO public USING (true);

-- Ensure boulders updates and archives work from shared devices
DROP POLICY IF EXISTS "Authenticated users can update boulders" ON public.boulders;
DROP POLICY IF EXISTS "Authenticated users can insert boulders" ON public.boulders;
DROP POLICY IF EXISTS "Authenticated users can delete boulders" ON public.boulders;
DROP POLICY IF EXISTS "Public can view boulders" ON public.boulders;
DROP POLICY IF EXISTS "Public can update boulders" ON public.boulders;
DROP POLICY IF EXISTS "Public can insert boulders" ON public.boulders;
DROP POLICY IF EXISTS "Public can delete boulders" ON public.boulders;

CREATE POLICY "Public can view boulders" ON public.boulders FOR SELECT TO public USING (true);
CREATE POLICY "Public can insert boulders" ON public.boulders FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Public can update boulders" ON public.boulders FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Public can delete boulders" ON public.boulders FOR DELETE TO public USING (true);

-- Ensure gyms and gym_areas work seamlessly from shared devices
DROP POLICY IF EXISTS "Public can view gyms" ON public.gyms;
DROP POLICY IF EXISTS "Public can insert gyms" ON public.gyms;
DROP POLICY IF EXISTS "Public can update gyms" ON public.gyms;
DROP POLICY IF EXISTS "Authenticated users can view gyms" ON public.gyms;
DROP POLICY IF EXISTS "Authenticated users can insert gyms" ON public.gyms;
DROP POLICY IF EXISTS "Authenticated users can update gyms" ON public.gyms;

CREATE POLICY "Public can view gyms" ON public.gyms FOR SELECT TO public USING (true);
CREATE POLICY "Public can insert gyms" ON public.gyms FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Public can update gyms" ON public.gyms FOR UPDATE TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public can view gym areas" ON public.gym_areas;
DROP POLICY IF EXISTS "Public can insert gym areas" ON public.gym_areas;
DROP POLICY IF EXISTS "Public can update gym areas" ON public.gym_areas;
DROP POLICY IF EXISTS "Public can delete gym areas" ON public.gym_areas;
DROP POLICY IF EXISTS "Authenticated users can view gym areas" ON public.gym_areas;
DROP POLICY IF EXISTS "Authenticated users can insert gym areas" ON public.gym_areas;
DROP POLICY IF EXISTS "Authenticated users can update gym areas" ON public.gym_areas;
DROP POLICY IF EXISTS "Authenticated users can delete gym areas" ON public.gym_areas;

ALTER TABLE public.gym_areas ADD COLUMN IF NOT EXISTS image_url TEXT;

CREATE POLICY "Public can view gym areas" ON public.gym_areas FOR SELECT TO public USING (true);
CREATE POLICY "Public can insert gym areas" ON public.gym_areas FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Public can update gym areas" ON public.gym_areas FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Public can delete gym areas" ON public.gym_areas FOR DELETE TO public USING (true);

-- Storage bucket configuration for boulder-photos & wall photos
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'boulder-photos',
    'boulder-photos',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "Public access to boulder-photos" ON storage.objects;
DROP POLICY IF EXISTS "Public can upload boulder-photos" ON storage.objects;
DROP POLICY IF EXISTS "Public can update boulder-photos" ON storage.objects;
DROP POLICY IF EXISTS "Public can delete boulder-photos" ON storage.objects;

CREATE POLICY "Public access to boulder-photos"
    ON storage.objects FOR SELECT
    TO public
    USING (bucket_id = 'boulder-photos');

CREATE POLICY "Public can upload boulder-photos"
    ON storage.objects FOR INSERT
    TO public
    WITH CHECK (bucket_id = 'boulder-photos');

CREATE POLICY "Public can update boulder-photos"
    ON storage.objects FOR UPDATE
    TO public
    USING (bucket_id = 'boulder-photos');

CREATE POLICY "Public can delete boulder-photos"
    ON storage.objects FOR DELETE
    TO public
    USING (bucket_id = 'boulder-photos');

-- Safety Snapshots table for cross-device cloud backups and rollback safety nets
CREATE TABLE IF NOT EXISTS public.safety_snapshots (
    id TEXT PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    boulder_count INT NOT NULL DEFAULT 0,
    attempt_count INT NOT NULL DEFAULT 0,
    climber_count INT NOT NULL DEFAULT 0,
    reason TEXT NOT NULL,
    data JSONB NOT NULL
);

ALTER TABLE public.safety_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.safety_snapshots REPLICA IDENTITY FULL;

CREATE INDEX IF NOT EXISTS idx_safety_snapshots_created_at ON public.safety_snapshots(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_safety_snapshots_user ON public.safety_snapshots(user_id);

DROP POLICY IF EXISTS "Public can view safety snapshots" ON public.safety_snapshots;
DROP POLICY IF EXISTS "Public can insert safety snapshots" ON public.safety_snapshots;
DROP POLICY IF EXISTS "Public can update safety snapshots" ON public.safety_snapshots;
DROP POLICY IF EXISTS "Public can delete safety snapshots" ON public.safety_snapshots;

CREATE POLICY "Public can view safety snapshots" ON public.safety_snapshots FOR SELECT TO public USING (true);
CREATE POLICY "Public can insert safety snapshots" ON public.safety_snapshots FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Public can update safety snapshots" ON public.safety_snapshots FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Public can delete safety snapshots" ON public.safety_snapshots FOR DELETE TO public USING (true);

-- Ensure full replica identity for realtime sync
ALTER TABLE public.boulders REPLICA IDENTITY FULL;
ALTER TABLE public.gym_areas REPLICA IDENTITY FULL;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
      AND schemaname = 'public' 
      AND tablename = 'boulders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.boulders;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
      AND schemaname = 'public' 
      AND tablename = 'gym_areas'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.gym_areas;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
      AND schemaname = 'public' 
      AND tablename = 'boulder_reviews'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.boulder_reviews;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables 
    WHERE pubname = 'supabase_realtime' 
      AND schemaname = 'public' 
      AND tablename = 'safety_snapshots'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.safety_snapshots;
  END IF;
END $$;
```

---

## 7. Development & Contribution Guidelines

1. **Verify Builds Before Committing**:
   Always run `cmd.exe /c npm run build` to guarantee zero TypeScript or bundle issues before committing.
2. **Preserve Documentation & Comments**:
   Keep existing code comments, docstrings, and type definitions intact.
3. **Keep Commits Atomic & Well-Described**:
   Follow conventional commit style (e.g. `feat: ...`, `fix: ...`, `refactor: ...`).
4. **Testing Offline Fallback**:
   Ensure modifications don't break the app when Supabase is disconnected or in demo mode.
