# Timeline Scrubber

## Sources
- Primary: [post](https://x.com/pengzheng_/status/2111568835316969732) by Peng Zheng. No code was found, so this is rebuilt from the clip.
- Found on: [Memorables](https://memorabl.es/work/timeline-scrollbar)

## Mechanism
- One tick for each day between the first and the last item. Months start with a longer tick, and days with an item are brighter.
- Ticks within 46 px of the pointer swell. They rise fast and fall slowly, which leaves a short tail.
- A day between two items stands in proportion between them, so the list and the bar always agree.

## What Copia changed or added
- Scroll the list and the bar follows, or drag the bar and the list follows.
- Optional click sound, made with Web Audio, no file.
- Arrow keys move by a day, Page keys by 30.

## Known differences from the original
- The original also has a wheel of days for touch. It is not here.
