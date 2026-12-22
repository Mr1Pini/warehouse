import type { Browser, PDFMargin } from "puppeteer" with { "resolution-mode": "import" };

const BROWSER_ARGS = ["--no-sandbox", "--disable-setuid-sandbox", "--font-render-hinting=none"];
const PDF_RENDER_TIMEOUT_MS = 15000;
const BROWSER_IDLE_MS = 60 * 1000;

let browserLaunch: Promise<Browser> | null = null;
let activeRenders = 0;
let idleTimer: NodeJS.Timeout | undefined;

async function launchBrowser(): Promise<Browser> {
  const { default: puppeteer } = await import("puppeteer");
  return puppeteer.launch({ headless: true, args: BROWSER_ARGS });
}

function sharedBrowser(): Promise<Browser> {
  if (browserLaunch) {
    return browserLaunch;
  }
  const launch = launchBrowser();
  browserLaunch = launch;
  const forget = () => {
    if (browserLaunch === launch) {
      browserLaunch = null;
    }
  };
  launch.then((browser) => browser.once("disconnected", forget), forget);
  return launch;
}

export async function closePdfBrowser(): Promise<void> {
  clearTimeout(idleTimer);
  const launch = browserLaunch;
  browserLaunch = null;
  if (!launch) {
    return;
  }
  const browser = await launch.catch(() => null);
  await browser?.close();
}

function scheduleIdleClose() {
  if (activeRenders > 0) {
    return;
  }
  idleTimer = setTimeout(() => {
    closePdfBrowser().catch((error) => console.error("Не вдалося закрити браузер для PDF", error));
  }, BROWSER_IDLE_MS);
  idleTimer.unref();
}

export async function htmlToPdf(html: string, margin: PDFMargin): Promise<Buffer> {
  clearTimeout(idleTimer);
  activeRenders += 1;
  try {
    const browser = await sharedBrowser();
    const page = await browser.newPage();
    try {
      await page.setContent(html, { waitUntil: "load", timeout: PDF_RENDER_TIMEOUT_MS });
      return Buffer.from(await page.pdf({ format: "A4", printBackground: true, margin }));
    } finally {
      await page.close();
    }
  } finally {
    activeRenders -= 1;
    scheduleIdleClose();
  }
}
