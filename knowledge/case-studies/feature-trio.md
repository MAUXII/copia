# Feature Trio

## Sources
- Primary: [post](https://x.com/RomaTesla/status/2122316404066242649) by Roman Tesliuk for ElevenLabs, found on [Recent](https://recent.design/i/wstxmxc-elevenlabs-feature-cards). Only the clip was used; no code was read.

## Mechanism
- Three seats stay. Only what is in them changes: 0.55 s with 10 px of blur, and each seat 70 ms after the one before.
- The ring around the pause button is the clock, one linear value from 0 to 1.

## What Copia changed or added
- Named tabs with arrow keys, so you can go back to a set.
- The clock stops under the pointer, off screen and with reduced motion.
- `visual` takes any React node.

## Known differences from the original
- The original also has small demos inside the cards. Ours show what you put in.
