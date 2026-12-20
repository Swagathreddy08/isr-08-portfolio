const { chromium } = require("playwright-core"),
  assert = require("assert/strict"),
  path = require("path"),
  url = require("url");
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  const errors = [],
    target = url.pathToFileURL(path.resolve("index.html")).href;
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    await page.addInitScript(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (value) => {
            window.copiedEmail = value;
          },
        },
      }),
    );
    await page.goto(target);
    await page.waitForSelector(".ready", { timeout: 6000 });
    await page.evaluate(() => document.fonts.ready);
    assert.match(await page.title(), /Full Stack AI Engineer/);
    assert.deepEqual(await page.locator("#projects .title").allTextContents(), [
      "Knowly", "AgentOS", "FinSight",
    ]);
    for (const [selector, count] of Object.entries({
      "#projects .source": 3,
      "#experience article": 2,
      "#skills dt": 9,
      "#education .education-row": 3,
      "#honors article": 3,
      "#certifications li": 5,
    })) {
      assert.equal(await page.locator(selector).count(), count, selector);
    }
    assert.equal(
      await page.locator("a.phone").getAttribute("href"),
      "tel:+918179524481",
    );
    assert.equal(
      await page.locator(".links a").getAttribute("href"),
      "https://www.linkedin.com/in/basani-inna-swagath-reddy",
    );
    assert.deepEqual(
      await page.locator('a[href^="mailto:"]').evaluateAll(links => links.map(a => a.href)),
      Array(2).fill("mailto:swagathreddy2004@gmail.com"),
    );
    const views = page.locator("[data-view]");
    for (let i of [1, 2, 3, 0]) {
      await views.nth(i).click();
      assert.equal(await views.nth(i).getAttribute("aria-pressed"), "true");
    }
    const canvas = page.locator("canvas"),
      r = await canvas.boundingBox();
    await page.mouse.move(r.x + r.width / 2, r.y + 120);
    await page.mouse.down();
    await page.mouse.move(r.x + 100, r.y + 100, { steps: 4 });
    await page.mouse.up();
    assert.equal(
      await page.locator("[data-view][aria-pressed=true]").count(),
      0,
    );
    await canvas.press("Home");
    assert.equal(await views.nth(0).getAttribute("aria-pressed"), "true");
    await canvas.press("ArrowRight");
    assert.equal(
      await page.locator("[data-view][aria-pressed=true]").count(),
      0,
    );
    await views.first().click();
    await page.locator("#theme").click();
    await page.reload();
    assert.equal(
      await page.locator("html").getAttribute("data-theme"),
      "light",
    );
    await page.locator("#theme").click();
    await page.locator("#copy").click();
    await page.waitForFunction(
      () => document.querySelector("#notice").childNodes.length > 0,
    );
    assert.equal(
      await page.evaluate(() => window.copiedEmail),
      "swagathreddy2004@gmail.com",
    );
    await page.locator("nav a").nth(1).click();
    await page.locator("summary").nth(1).click();
    assert.equal(await page.locator("details[open]").count(), 2);
    await page.locator("summary").nth(1).click();
    await page.locator("footer a").last().click();
    await page.reload();
    for (const width of [1920, 1280, 1024, 891, 820, 768, 600, 390, 360, 320]) {
      await page.setViewportSize({ width, height: 844 });
      const info = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        document.querySelector(".actions").getBoundingClientRect().right,
        document.querySelector(".controls").getBoundingClientRect().left,
      ]);
      console.log(width, info);
      assert.equal(info[0], width);
    }
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type.includes("webgl")
          ? null
          : original.call(this, type, ...args);
      };
      Object.defineProperty(navigator, "clipboard", { value: undefined });
    });
    await p.goto(target);
    await p.locator("#copy").click();
    assert.equal(
      await p.locator("#notice input").inputValue(),
      "swagathreddy2004@gmail.com",
    );
    for (let i = 0; i < 4; i++) {
      await p.locator("[data-view]").nth(i).click();
      await p.locator("img").evaluate((img) => img.decode());
      assert.equal(
        await p.locator("img").evaluate((img) => img.naturalWidth),
        1500,
      );
    }
    assert.deepEqual(errors, []);
    console.log("pass");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
