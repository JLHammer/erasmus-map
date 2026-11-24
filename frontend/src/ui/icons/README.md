# Animated icons

Animated icons copied from [lucide-animated](https://lucide-animated.com/) ([source](https://github.com/pqoqubbw/icons), MIT). Plain icons come straight from `lucide-react` and don't belong here.

The MIT licence requires its copyright notice to travel with the copied code, so it's in [`LICENSE`](LICENSE) in this folder. Keep that file, and keep the icons in this folder.

Copy each icon's file by hand; don't use the shadcn CLI. Then adapt it:

- **Styling:** replace Tailwind classes with styled-components, with colours from `styles/theme.ts`.
- **Trigger:** start the animation on tap, not hover (the screen is touch-only).
- **Reduced motion:** skip the animation when reduced motion is on (Motion's `useReducedMotion`).

One icon per file, in PascalCase like the rest of `ui/` (e.g. `InfoIcon.tsx`).

## Made here

A few plain icons Lucide doesn't have are made here from Lucide's own paths, in its style:

- [`WavesOffIcon.tsx`](WavesOffIcon.tsx): `waves` with the slash of Lucide's "-off" icons, for the dock's coastlines switch.
