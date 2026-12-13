# Mouaid Yahiaoui — Virtual Art-Gallery Portfolio

Interactive virtual museum portfolio built with [Astro](https://astro.build) and [Three.js](https://threejs.org).

```bash
npm install
npm run dev       # http://localhost:4321
npm run build     # static output in dist/
npm run preview   # preview built dist/ locally
```

## Architecture

- **3D Curved Corridor (`src/gallery/`):** Procedural curved obsidian gallery with 10 mitered satin-brass exhibit frames (5 Projects along the left wall, 5 Degrees & Certificates along the right wall), warm amber overhead spotlights, continuous baseboard LED strips, and real-time blurred planar floor reflections.
- **Exhibit Artwork (`src/gallery/ExhibitArt.ts`):** HiDPI museum canvas posters generated for every exhibit plus live GPU-native `VideoTexture` playback inside featured video frames (`AVI-Conseil` and `Boutique`).
- **Recruiter Controls (`src/components/`):** Category filters (`All`, `Projects`, `Education`, `Certificates`), Quick-Jump Exhibition Index, Curatorial Detail Drawer, About / Contact / Print-Ready Resume modal, and a swipeable dark-museum mobile/2D gallery view.
- **Standalone Project Routes (`src/pages/work/[slug].astro`):** Shareable static case-study pages styled in the same obsidian & brass aesthetic, linking back directly into the focused 3D exhibit via `/#exhibit-<slug>`.

## Editing content

- **Projects:** `src/data/projects.ts`
- **Education, Certificates, Profile, Skills & Contact:** `src/data/gallery.ts`
- **Videos & Posters:** `public/videos/<name>.mp4` with a matching poster in `src/assets/posters/`.

## Deploying

Any static host works (GitHub Pages, Netlify, Vercel, Cloudflare Pages, Render): build command `npm run build`, publish directory `dist`. Set `site` in `astro.config.mjs` to the final URL.
