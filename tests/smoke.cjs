const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');

const catalog = JSON.parse(fs.readFileSync('db/catalog.json', 'utf8'));
const workspace = JSON.parse(
  fs.readFileSync('server/workspace.js', 'utf8').trim().replace(/^export default /, '').replace(/;$/, '')
);
const answerKeys = JSON.parse(
  fs.readFileSync('server/answer-keys.js', 'utf8').trim().replace(/^export default /, '').replace(/;$/, '')
);

// 1. Static catalog, workspace, and security boundary checks
assert.equal(catalog.lessons.length, 102);
assert.equal(catalog.modules.length, 80);
assert.equal(catalog.courses.length, 22);
assert.equal(new Set(catalog.lessons.map((x) => x.id)).size, 102);
assert.equal(answerKeys.length, 102);
new Function(workspace.script);
for (const l of catalog.lessons) {
  assert(workspace.body.includes('data-curriculum-lesson="' + l.legacyIndex + '"'));
}

const root = path.resolve('dist');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert(!html.includes('data-curriculum-lesson='), 'Public HTML must not leak curriculum content');
assert(!fs.existsSync(path.join(root, 'server/workspace.js')), 'server/workspace.js must stay server-only');
assert(fs.existsSync(path.join(root, 'favicon.svg')), 'favicon.svg must be bundled in dist/');
assert(fs.existsSync(path.join(root, 'manifest.webmanifest')), 'manifest.webmanifest must be bundled in dist/');
assert(fs.existsSync(path.join(root, 'sw.js')), 'sw.js must be bundled in dist/');
const swSrc = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
assert(swSrc.includes('/api/'), 'Service worker must explicitly bypass /api/ routes');

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404);
    return res.end('Not found');
  }
  const type = ({
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.html': 'text/html',
    '.svg': 'image/svg+xml',
    '.webmanifest': 'application/manifest+json'
  })[path.extname(file)] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type });
  res.end(fs.readFileSync(file));
});

async function mountWorkspaceInPage(page) {
  await page.evaluate((ws) => {
    const sheet = document.createElement('style');
    sheet.id = 'memberStyles';
    sheet.textContent = ws.style;
    document.head.append(sheet);
    const rootEl = document.getElementById('memberWorkspace');
    rootEl.innerHTML = ws.body;
    document.getElementById('accessShell').hidden = true;
    rootEl.hidden = false;
    rootEl.inert = false;
    document.body.dataset.view = 'dashboard';
    history.replaceState(null, '', '#dashboard');
    const run = document.createElement('script');
    run.textContent = ws.script;
    rootEl.append(run);
    const syncEl = document.getElementById('memberSyncStatus');
    if (syncEl) syncEl.textContent = 'Cloud connected';
  }, workspace);
}

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  let browser;
  try {
    const launchOpts = { headless: true };
    if (process.env.PLAYWRIGHT_EXECUTABLE_PATH) {
      launchOpts.executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH;
    }
    browser = await chromium.launch(launchOpts);
    const url = 'http://127.0.0.1:' + server.address().port;

    // 2. Public onboarding & responsive checks across 5 viewports
    for (const viewport of [
      { width: 320, height: 640 },
      { width: 360, height: 740 },
      { width: 390, height: 844 },
      { width: 820, height: 1180 },
      { width: 1440, height: 900 }
    ]) {
      const page = await browser.newPage({ viewport });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(url + '/#lesson-102');
      await page.locator('#accessTitle').waitFor({ state: 'visible' });
      assert.equal(await page.locator('#accessTitle').innerText(), 'Create an account.');
      const formBox = await page.locator('#accessGrid > .access-form-side').boundingBox();
      const brandBox = await page.locator('#accessGrid > .access-visual').boundingBox();
      assert(formBox && brandBox, 'Missing auth layout');
      if (viewport.width <= 900) {
        assert(formBox.y < brandBox.y, 'Mobile auth form must come before the brand illustration');
        assert(formBox.width >= Math.min(viewport.width, 520) - 60, 'Mobile form is unnecessarily narrow');
        assert(formBox.width <= 520, 'Tablet form must have a readable maximum width');
      } else {
        assert(brandBox.x < formBox.x, 'Desktop editorial split must remain intact');
      }
      await page.locator('#switchMode').click();
      assert.equal(await page.locator('#accessTitle').innerText(), 'Welcome back.');
      await page.locator('#forgotPassword').click();
      assert.equal(await page.locator('#accessTitle').innerText(), 'Reset your password.');
      assert(await page.locator('#passwordField').isHidden());
      await page.locator('#switchMode').click();
      assert.equal(await page.locator('#accessTitle').innerText(), 'Welcome back.');
      await page.locator('#togglePassword').click();
      assert.equal(await page.locator('#accessPassword').getAttribute('type'), 'text');
      await page.locator('#previewButton').click();
      await page.locator('#previewScreen').waitFor({ state: 'visible' });
      assert.equal(await page.locator('#memberWorkspace').innerHTML(), '');
      await page.locator('#prevLabNext').click();
      assert.equal(await page.locator('#prevLabStep').innerText(), 'Step 2 / 3');
      await page.locator('#prevGdStep').click();
      assert((await page.locator('#prevGdReadout').innerText()).includes('Step 1'));
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Public preview overflows viewport at ' + viewport.width
      );
      await page.locator('#previewJoin').click();
      assert.equal(await page.locator('#accessTitle').innerText(), 'Create an account.');
      assert.deepEqual(errors, []);
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Onboarding overflows viewport at ' + viewport.width
      );
      await page.close();
    }

    // 3. Authenticated workspace E2E checks (desktop + mobile)
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      const page = await browser.newPage({ viewport });
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(url + '/');
      await mountWorkspaceInPage(page);

      // Dashboard check + Mixed Review drill
      await page.locator('#dashboardView').waitFor({ state: 'visible' });
      assert.equal(await page.locator('#divisionStrip .div-card').count(), 5);
      await page.locator('#dailyGoalSelect').selectOption('30');
      assert((await page.locator('#dailyGoalProgress').innerText()).includes('30 min'));
      await page.locator('#startReviewDrill').click();
      await page.locator('#reviewModal').waitFor({ state: 'visible' });
      await page.locator('[data-drill-opt]').first().click();
      await page.locator('#drillNext').waitFor({ state: 'visible' });
      await page.locator('#reviewClose').click();
      assert(await page.locator('#reviewModal').isHidden());
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Dashboard overflows viewport at ' + viewport.width
      );

      // Command palette quick-jump to Lesson 70 (Attention and embeddings)
      await page.locator('#cmdTrigger').click();
      await page.locator('#cmdPalette').waitFor({ state: 'visible' });
      await page.locator('#cmdInput').fill('Attention and embeddings');
      await page.locator('#cmdResults .cmd-item').first().click();
      await page.locator('#extendedView').waitFor({ state: 'visible' });
      assert.equal(await page.locator('#extendedMain h1').innerText(), 'Attention and embeddings');
      assert.equal(await page.locator('#extendedMain .extended-section').count(), 3);
      assert.equal(await page.locator('#extendedMain .lesson-outcomes li').count(), 3);
      assert((await page.locator('#extendedMain .section-prose p').count()) >= 6, 'Extended lessons must render multi-paragraph textbook prose');
      assert.equal(await page.locator('#extendedMain .callout.takeaway').count(), 1);
      assert((await page.locator('#extendedMain .code .run-snippet').count()) >= 2, 'Runnable extended lessons must expose inline ▶ Run buttons');

      // Attention Heatmap Visual Lab interaction
      await page.locator('[data-vlab="attention"]').waitFor({ state: 'visible' });
      await page.locator('[data-att-causal]').check();
      assert.equal(await page.locator('[data-att-mode]').innerText(), 'Causal (decoder)');

      // Gradient Descent Visual Lab (#lesson-42) & Confusion Matrix Lab (#lesson-58)
      await page.evaluate(() => { location.hash = '#lesson-42'; });
      await page.locator('[data-vlab="gradient"]').waitFor({ state: 'visible' });
      await page.locator('[data-gd-step]').click();
      assert.equal(await page.locator('[data-gd-steps]').innerText(), '1');
      await page.evaluate(() => { location.hash = '#lesson-58'; });
      await page.locator('[data-vlab="threshold"]').waitFor({ state: 'visible' });
      assert.equal(await page.locator('.cm-grid .cm-cell').count(), 4);

      // Return to Lesson 70 for bookmark, Python lab, quiz, and notes checks
      await page.evaluate(() => { location.hash = '#lesson-70'; });
      await page.locator('#extendedView').waitFor({ state: 'visible' });
      await page.locator('#extBookmark').click();
      assert.equal(await page.locator('#extBookmark').getAttribute('aria-pressed'), 'true');
      await page.locator('[data-ext-tab="practice"]').click();
      await page.locator('#extRunPy').waitFor({ state: 'visible' });
      await page.locator('#extCheckPy').waitFor({ state: 'visible' });
      await page.locator('[data-ext-tab="learn"]').click();
      await page.locator('#extFinish').click();
      await page.locator('[data-ext-tab="check"]').click();
      await page.locator('#extQuiz input[name="e0"][value="0"]').check();
      await page.locator('#extQuiz input[name="e1"][value="1"]').check();
      await page.locator('#extQuiz input[name="e2"][value="0"]').check();
      await page.locator('#extQuiz button[type="submit"]').click();
      assert((await page.locator('#extResult').innerText()).includes('/3'));
      await page.locator('[data-ext-tab="notes"]').click();
      await page.locator('#extNotes').fill('Scaled dot-product attention notes');
      assert((await page.locator('#extNotesCount').innerText()).includes('34'));
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Extended lesson overflows viewport at ' + viewport.width
      );

      // Curriculum filters & bookmark filter
      await page.locator('a[data-view-link="curriculum"]').click();
      await page.locator('#curriculumView').waitFor({ state: 'visible' });
      await page.locator('[data-status-filter="bookmarked"]').click();
      assert((await page.locator('#searchCount').innerText()).includes('1 lesson'));
      await page.locator('[data-status-filter="all"]').click();
      await page.locator('#curriculumSearch').fill('Transformers');
      assert(await page.locator('#noResults').isHidden());
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Curriculum overflows viewport at ' + viewport.width
      );

      // Lesson 1 interactive stepper & Python studio
      await page.evaluate(() => { location.hash = '#lesson'; });
      await page.locator('#lessonView').waitFor({ state: 'visible' });
      assert.equal(await page.locator('#lesson-title').innerText(), 'Variables, objects and data types');
      await page.locator('#labNext').click();
      assert.equal(await page.locator('#labStep').innerText(), 'STEP 2 OF 3');
      await page.locator('#t-practice').click();
      assert.equal(await page.locator('#lessonView .py-studio').count(), 3);
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Lesson 1 overflows viewport at ' + viewport.width
      );

      // Study Coach drawer: Context-Aware AI Tutor chat + static Python draft analysis
      await page.evaluate(() => {
        window.learnAICloud = window.learnAICloud || {};
        window.learnAICloud.request = async (path, method, payload) => {
          if (path === '/api/tutor' && method === 'POST') {
            return {
              reply: 'Use **`.copy()`** to clone the list:\n```python\nbackup = scores.copy()\n```',
              model: 'gemini-2.5-flash',
              provider: 'gemini',
              remaining: 19
            };
          }
          throw new Error('Unexpected API path: ' + path);
        };
      });
      await page.locator('#lesson1Coach').click();
      await page.locator('#coachDrawer').waitFor({ state: 'visible' });
      await page.locator('[data-coach-mode="chat"]').waitFor({ state: 'visible' });
      assert.equal(await page.locator('[data-coach-mode="chat"]').getAttribute('aria-pressed'), 'true');
      await page.locator('[data-tutor-prompt]').first().click();
      await page.locator('.tutor-msg.assistant .tutor-code').waitFor({ state: 'visible' });
      assert((await page.locator('.tutor-msg.assistant').innerText()).includes('scores.copy()'));
      await page.locator('#tutorClear').click();
      await page.locator('.tutor-empty').waitFor({ state: 'visible' });
      await page.locator('[data-coach-mode="analyze"]').click();
      assert((await page.locator('#coachOutput').innerText()).length > 20);
      await page.locator('#coachClose').click();
      assert(await page.locator('#coachDrawer').isHidden());

      // Performance analytics view
      await page.locator('a[data-view-link="performance"]').click();
      await page.locator('#performanceView').waitFor({ state: 'visible' });
      assert.equal(await page.locator('#weekChart svg').count(), 1);
      await page.locator('[data-rhythm-range="30"]').click();
      assert.equal(await page.locator('[data-rhythm-range="30"]').getAttribute('aria-pressed'), 'true');
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Performance overflows viewport at ' + viewport.width
      );

      // Portfolio & Transcript view
      await page.locator('a[data-view-link="portfolio"]').click();
      await page.locator('#portfolioView').waitFor({ state: 'visible' });
      await page.locator('#portfolioName').fill('Ada Lovelace');
      assert((await page.locator('#portfolioCardPreview').innerHTML()).includes('Ada Lovelace'));
      assert.equal(await page.locator('#portfolioTableBody tr').count(), 22);
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Portfolio overflows viewport at ' + viewport.width
      );

      // Guided Division Mini-Projects view
      await page.locator('a[data-view-link="projects"]').click();
      await page.locator('#projectsView').waitFor({ state: 'visible' });
      assert.equal(await page.locator('#projectsGrid .project-card').count(), 5);
      await page.locator('[data-proj-check="div1-cli-toolkit:0"]').check();
      assert((await page.locator('#projCriteriaCount').innerText()).includes('1 /'));
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Projects view overflows viewport at ' + viewport.width
      );

      // Persistent Python & NumPy Sandbox view
      await page.locator('a[data-view-link="sandbox"]').click();
      await page.locator('#sandboxView').waitFor({ state: 'visible' });
      await page.locator('#sandboxPreset').selectOption('metrics-cost');
      assert((await page.locator('#sandboxCode').inputValue()).includes('tau'));
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Sandbox view overflows viewport at ' + viewport.width
      );

      // Anchored Profile Dropdown Menu -> Dedicated Full-Page Settings (#profile)
      await page.locator('#memberAccountButton').click();
      await page.locator('#profileMenu').waitFor({ state: 'visible' });
      await page.locator('[data-menu-section="profile"]').click();
      await page.locator('#profileView').waitFor({ state: 'visible' });
      assert(await page.locator('#profileMenu').isHidden());
      await page.locator('[data-avatar-tone="amber"]').click();
      await page.locator('#settingsDisplayName').fill('Grace Hopper');
      await page.locator('#settingsHeadline').fill('Distributed ML Systems');
      await page.locator('#settingsProfileForm button[type="submit"]').click();
      assert.equal(await page.locator('#memberAvatar').innerText(), 'GH');
      assert.equal(await page.locator('#memberAccountLabel').innerText(), 'Grace');
      await page.locator('[data-settings-tab="preferences"]').click();
      await page.locator('[data-font-size="comfortable"]').click();
      await page.locator('[data-settings-tab="data"]').click();
      await page.locator('#settingsSyncNow').waitFor({ state: 'visible' });
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        'Settings view overflows viewport at ' + viewport.width
      );

      assert.deepEqual(errors, [], 'Unexpected page errors at ' + viewport.width + ': ' + errors.join('; '));
      await page.close();
    }

    console.log('Public onboarding and authenticated workspace E2E checks passed.');
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
