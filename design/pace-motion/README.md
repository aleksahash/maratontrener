# Prolazna vremena maratona

Ova HyperFrames kompozicija je izvor kratkog videa na naslovnoj strani. Aplikacija služi već izvezen video i statičnu sliku iz direktorijuma `public/`.

Za ponovno renderovanje, kopiraj `index.html` u privremeni direktorijum i pokreni sledeće komande u njemu. HyperFrames za renderovanje koristi FFmpeg i Chromium.

```sh
npm install --no-save --no-package-lock gsap @fontsource/barlow-condensed @fontsource/ibm-plex-mono
npx hyperframes lint
npx hyperframes render --output pace-motion.mp4
```
