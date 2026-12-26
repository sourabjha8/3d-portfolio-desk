// Run with the local Vite server running. Capture the real, untransformed job list as print artwork.
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const page = await browser.newPage({ viewport:{width:390,height:844}, deviceScaleFactor:3, reducedMotion:'reduce' });
    await page.goto('http://127.0.0.1:5251/?mobile=1');
    await page.addStyleTag({content:`
      .portrait #experience article {transform:none;box-shadow:none;width:350px;height:536px;padding:28px 20px 0}
      .portrait #experience .job {padding:13px 0;font-size:16px;line-height:1.32}
      .portrait #experience .job strong {font-size:19px}
      .portrait #experience .job small {font-size:15px}
      .portrait #experience .pill,.portrait #experience article:before {display:none}
    `});
    const sheet=page.locator('#experience article');
    await sheet.scrollIntoViewIfNeeded();
    await page.evaluate(async()=>{ await document.fonts.ready; await Promise.all([...document.querySelectorAll('#experience img')].map(img=>img.decode())); });
    await sheet.screenshot({path:'.tmp/experience-print.png'});
  } finally {await browser.close();}
})();
