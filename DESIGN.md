# Trim design direction

The visual system for Trim’s calculator and model comparison views.

- Primary action: warm amber `#ffbf59`, with dark text.
- Page surface: oat `#f1ede5`; content cards: white.
- Main text: `#241b14`; secondary text: `#5c5148`.
- Large, heavy display headings; quieter labels and body copy.
- Self-hosted Geist for display headings, labels, and body text.
- Cards use 24px corners; primary buttons use pill shapes.
- Surface contrast provides depth. Avoid decorative shadows.
- Keep one obvious action per step: enter workloads, then compare.
- Show results in a dedicated view with a clear way back to editing.
- Preserve visible focus, native form semantics, and mobile layouts.

Motion uses selected transitions-dev snippets: headline reveal, comparison-panel reveal, and accordion expansion. Reduced-motion settings disable movement. Keyboard-triggered panel and accordion changes are immediate. Frequently edited costs update without animation.
