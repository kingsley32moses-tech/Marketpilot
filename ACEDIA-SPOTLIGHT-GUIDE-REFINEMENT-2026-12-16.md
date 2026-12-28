# Acedia Spotlight Guide Refinement — 16 December 2026

Updated `client/src/YourAcediaGuide.jsx` and `client/src/your-acedia-guide.css` to give the existing role-aware guide an Acedia-native spotlight coachmark presentation.

- Deep Acedia blue, warm gold focus ring and compact anchored instruction card.
- Spotlight dims the surrounding interface while leaving the highlighted real control available for interaction.
- Desktop coachmark positions beside the current target; mobile uses a compact bottom sheet to avoid covering the highlighted control.
- Position recalculates on scrolling and resizing; reduced-motion preference is respected.
- Existing role content, navigation, progress persistence, permissions and tutorial controls are retained.

Validation: 128 regression tests passed; source audit passed 238 checks; role-workflow audit passed 67 checks. Vite production build not run because workspace dependencies are not installed. No live deployment or database changes performed.
