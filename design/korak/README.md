# Od plana do cilja

HyperFrames kompozicija za prikaz nedelje treninga na naslovnoj strani. Video je bez zvuka i pokreće se na zahtev. Tekst i grafikon ostaju dostupni u interaktivnom prikazu iznad animacije.

Renderovanje iz korena projekta uz FFmpeg i FFprobe u putanji:

```sh
npx hyperframes lint design/korak
npx hyperframes render design/korak --output public/korak.mp4 --quality standard
```
