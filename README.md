# 360 Viewer

A tiny, mobile-friendly web app to view 360° equirectangular panoramas.

Upload a 2:1 equirectangular/panoramic photo and it's mapped onto an inverted sphere
you can look around — drag/swipe to pan, pinch or scroll to zoom, and optionally use
your device's gyroscope to look around by moving your phone.

No build step, no backend — everything runs client-side in the browser.

## Usage

Just open `index.html` (or serve the folder statically) and choose or drop a photo.

## Features

- Drag & drop or tap-to-upload image picker
- 2:1 aspect ratio detection with a warning if the image isn't equirectangular
- Touch drag / mouse drag to look around
- Pinch-to-zoom and scroll-wheel zoom
- Optional device-orientation (gyroscope) look-around on supported mobile browsers
- Fullscreen toggle
- Responsive, mobile-first UI

## Tech

Plain HTML/CSS/JS using [three.js](https://threejs.org/) (loaded via CDN/import map) for WebGL rendering.

## Local development

Any static file server works, e.g.:

```
npx serve .
```

Then open the printed local URL on desktop or your phone (same network).
