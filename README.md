# ISR 08 · Inna Swagath Reddy

[Open the live portfolio](https://swagathreddy08.github.io/isr-08-portfolio/)

My full-stack AI engineering portfolio features Knowly, AgentOS, and FinSight, along with the technologies behind them, my two internships, education, awards, and certifications. The interactive race car is built with Three.js.

![Desktop portfolio with the red ISR 08 car and camera controls](Desktop-preview.png)

## Open the portfolio

[Download the project](https://github.com/Swagathreddy08/isr-08-portfolio/archive/refs/heads/main.zip), extract it, and open `index.html` in Chrome. The page works offline with no installation. Email and LinkedIn links open their respective services.

[View the mobile layout](Mobile-preview.png)

## Explore the car

- Drag to orbit, or focus the car with Tab and use the arrow keys. Home resets the camera.
- Switch between front, side, top, and rear views. Select **360°** to play one revolution.
- With reduced motion enabled, camera changes are instant. When WebGL 2 is unavailable, the four camera buttons switch between rendered images.

The theme switch remembers your preference when local storage is available. If the browser blocks clipboard access, **Copy email** selects the address for manual copying.

## Development

The project includes the complete offline page and the source used to build it. To make changes, use Node.js 20 or later, npm, and Google Chrome.

```sh
npm ci
npm run build
npm test
```

| File | Purpose |
| --- | --- |
| `page.html` | Profile content, responsive styles, theme, and accessible controls |
| `car.js` | Three.js geometry, procedural textures, lighting, and camera movement |
| `angle0.webp` through `angle3.webp` | Fallback views of the same model |
| `build.cjs` | Embeds the car viewer, fonts, image assets, and license notices into `index.html` |
| `test.cjs` | Runs browser checks with Playwright and Chrome |

The checks cover widths from 320 to 1920 pixels, offline rendering, theme persistence, keyboard and drag controls, project expansion, clipboard behavior, and the WebGL fallback.

Three.js, Barlow, Barlow Condensed, and Racing Sans One are bundled with their license notices at the end of `index.html`.
