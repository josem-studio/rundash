# RUNDASH — logo assets

## Included
- `rundash-app-icon.svg` — app icon, orange tile + white track-R (the main app mark).
- `rundash-icon-1024.png`, `512.png`, `192.png`, `180.png`, `48.png`, `32.png` — raster exports.
- `rundash-mark-orange.svg` — standalone orange mark for dark backgrounds.
- `rundash-mark-white.svg` — standalone white mark for dark/orange backgrounds.
- `rundash-mark-black.svg` — standalone black mark for light backgrounds.
- `rundash-lockup-dark.svg` — horizontal wordmark for dark headers.
- `rundash-lockup-light.svg` — horizontal wordmark for light headers.

## Suggested placement in a Vite / React app
Copy the files into `public/brand/`.

Use the app icon in `index.html`:
```html
<link rel="icon" type="image/png" sizes="32x32" href="/brand/rundash-icon-32.png" />
<link rel="apple-touch-icon" href="/brand/rundash-icon-180.png" />
```

Use the SVG mark in React:
```jsx
<img src="/brand/rundash-app-icon.svg" alt="RUNDASH" width="40" height="40" />
```

Use the full wordmark in a dark header:
```jsx
<img src="/brand/rundash-lockup-dark.svg" alt="RUNDASH — Train, Track, Progress" />
```

## Brand colours
- RUNDASH orange: `#FF4B16`
- Near-black: `#111111`
- White: `#FFFFFF`

## Notes
The icon is deliberately symbol-only: no tiny text, no gradients, and no decorative border.
SVG files are editable vector artwork and scale cleanly. PNG files are ready-made raster exports.
The lockup uses a system sans-serif italic wordmark; for exact typography across all machines, convert the text to outlines in a vector editor after choosing the final font.
