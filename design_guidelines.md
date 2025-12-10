# OpticOS Design Guidelines

## Design Approach

**Hybrid Approach**: Drawing inspiration from modern Web3 dashboards (Phantom, Rainbow), desktop OS interfaces (macOS, Windows 11), and premium productivity tools (Linear, Notion) while maintaining a systematic design foundation for consistency.

**Core Aesthetic**: Futuristic Web3 operating system with glassmorphism, ambient effects, and premium polish. The interface should feel like a next-generation desktop OS built for the blockchain era.

## Design Principles

1. **Spatial Hierarchy**: Multiple z-index layers (desktop → windows → modals → tooltips)
2. **Fluid Motion**: Smooth transitions and micro-interactions throughout
3. **Glassy Depth**: Glassmorphism with backdrop blur effects for elevated surfaces
4. **Accessible Power**: Complex features made approachable through intuitive UI

## Typography

**Font Stack**: 
- Primary: Inter (system UI, body text, app content)
- Accent: Space Grotesk (headlines, branding, app titles)

**Hierarchy**:
- App Window Titles: text-lg font-semibold
- Section Headers: text-base font-medium
- Body Content: text-sm font-normal
- Labels/Captions: text-xs font-medium
- Wallet Address/Codes: font-mono text-sm
- Dashboard Brand: text-2xl font-bold (Space Grotesk)

## Layout System

**Spacing Primitives**: Tailwind units of 2, 4, 6, 8, 12, 16
- Tight spacing: p-2, gap-2 (chips, tags)
- Standard spacing: p-4, gap-4 (cards, form fields)
- Comfortable spacing: p-6, gap-6 (sections, panels)
- Generous spacing: p-8, gap-8 (windows, major containers)
- Large spacing: p-12, p-16 (dashboard margins)

**Grid System**:
- Dashboard: Full viewport with fixed taskbar (h-16 bottom)
- App Launcher: grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-6
- File Grid: grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4
- Vault Cards: grid-cols-1 md:grid-cols-2 gap-4

## Component Library

### Desktop Environment

**Taskbar** (bottom, fixed):
- Height: h-16
- Contains: App icons, system tray, clock, wallet balance, profile
- Glassmorphic background with backdrop-blur-xl
- Active app indicators with subtle glow

**App Launcher**:
- Centered modal/overlay when activated
- App icons: w-20 h-20 with rounded-2xl containers
- Hover state: scale and lift effect
- Icon + label below pattern
- Quick search bar at top (Command+K trigger)

**Window Management**:
- Windows: Draggable, resizable, with title bar (h-12)
- Controls: Close, minimize, maximize (left or right aligned)
- Default size: w-[800px] h-[600px], centered
- Max 4-5 windows open simultaneously
- Window stacking with z-index management
- Minimize animates to taskbar

### Core UI Elements

**Buttons**:
- Primary: px-6 py-2.5 rounded-lg font-medium
- Secondary: px-6 py-2.5 rounded-lg border
- Icon-only: p-2 rounded-lg
- Destructive: Use for delete/logout actions
- Glassmorphic variant for overlays with backdrop-blur

**Input Fields**:
- Height: h-11
- Padding: px-4
- Border radius: rounded-lg
- Labels: text-sm font-medium mb-2
- Icons: left padding pl-11 when icons present
- Focus ring: ring-2 ring-offset-2

**Cards**:
- Standard: p-6 rounded-xl border
- Glassmorphic: backdrop-blur-xl with subtle border
- Hover: subtle lift (translate-y-[-2px])
- Shadow elevation for depth

**Modals/Overlays**:
- Backdrop: backdrop-blur-sm with overlay
- Modal container: max-w-2xl rounded-2xl p-6
- Close button: top-right absolute
- Slide-up animation on enter

### App-Specific Components

**OpticOS Chat**:
- Message bubbles: max-w-[70%] rounded-2xl p-3
- Own messages: right-aligned
- Other messages: left-aligned with avatar (w-8 h-8)
- Timestamp: text-xs below messages
- Input: Fixed bottom with send button
- Typing indicator: animated dots

**OpticOS Vault**:
- Password cards: p-4 rounded-lg with grid layout
- Strength meter: h-1 rounded-full visual bar
- Icon + service name + username layout
- Copy button: icon-only with confirmation toast
- Categories: tab navigation or sidebar

**OpticOS Drive**:
- View toggle: grid/list switch in toolbar
- File items: thumbnail + name + size + date
- Folder: icon w-12 h-12 with badge count
- Upload zone: border-dashed with drag-over state
- Preview modal: centered with navigation arrows

**OpticOS Authenticator**:
- Code cards: prominent display with circular countdown
- Code format: XXX XXX (6 digits, monospace)
- Provider icon + name + issuer
- Countdown ring: stroke animation
- Grid layout: 2 columns on desktop

**OpticOS Calendar**:
- View selector: Day/Week/Month tabs
- Event blocks: rounded-md with time labels
- Time grid: hourly divisions for day/week view
- Month view: grid-cols-7 with day cells
- Event modal: slide-over panel from right
- Mini calendar: sidebar widget

**OpticOS Assistant**:
- Chat interface: full height with header
- Message bubbles: different styling for user vs AI
- Markdown rendering: code blocks with syntax highlighting
- Streaming: cursor animation for typing effect
- Conversation list: sidebar with timestamps
- Input: multi-line textarea with send button

### Navigation & System

**System-wide Search (Command+K)**:
- Centered modal: max-w-2xl
- Input at top with large text
- Results grouped by category (Apps, Files, Contacts)
- Keyboard navigation support
- Recent searches shown when empty

**Notification System**:
- Toasts: bottom-right, slide-in animation
- Duration: 4-6 seconds with progress bar
- Icon + message + action button layout
- Notification center: slide-over from right
- Badge counts on taskbar icon

**Profile/Settings**:
- Dropdown or slide-over panel
- Avatar: w-10 h-10 rounded-full
- Wallet address: truncated with copy button
- Quick actions: Settings, Disconnect, Theme toggle
- Balance display: prominent with SOL symbol

## Animations

**Use sparingly but meaningfully**:
- Window open/close: scale + fade (200ms)
- Page transitions: slide + fade (150ms)
- Hover effects: scale(1.02) or translate-y-[-2px] (100ms)
- Loading states: pulse or spinner
- Toast notifications: slide-in-right (200ms)
- Avoid: Excessive parallax, continuous animations, distracting loops

## Accessibility

- All interactive elements: min h-11 (44px touch target)
- Focus indicators: clear ring-2 on all focusable elements
- Keyboard navigation: full support with visible focus states
- ARIA labels: all icon-only buttons
- Color contrast: ensure readability on glassmorphic surfaces
- Screen reader: proper semantic HTML and labels

## Branding Integration

- Logo: Display in top-left of dashboard and window title bars
- Use provided purple gradient circular logo
- Favicon: Use the provided logo asset
- Brand presence: Subtle but consistent throughout interface

## Key UX Patterns

- **First-time Experience**: Wallet connection modal as entry point
- **Empty States**: Helpful illustrations + clear CTAs for each app
- **Loading States**: Skeleton screens for content, spinners for actions
- **Error States**: Friendly messages with recovery actions
- **Contextual Help**: Tooltips on hover, help icons where needed
- **Responsive Design**: Desktop-first (1280px+), graceful mobile degradation