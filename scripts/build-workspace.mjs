import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(import.meta.dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const lessons = JSON.parse(read('src/workspace/data/lessons.json'));
const structure = JSON.parse(read('src/workspace/data/structure.json'));
const catalog = JSON.parse(read('db/catalog.json'));

assert.equal(lessons.length, 101, 'Expected 101 extended lessons (102 total with Lesson 1.1)');
assert.equal(catalog.lessons.length, 102, 'Expected 102 lessons in db/catalog.json');

const escapeHTML = (s) => String(s).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const discloseSvg = '<svg class="ui-icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><use href="#lai-disclose"></use></svg>';

function lessonHref(idx) {
  return idx === 0 ? '#lesson' : `#lesson-${idx + 1}`;
}
function lessonTitle(idx) {
  return idx === 0 ? 'Variables, objects and data types' : lessons[idx - 1].title;
}
function lessonNumber(idx) {
  return idx === 0 ? '1.1' : lessons[idx - 1].number;
}
function isPythonLab(idx) {
  if (idx === 0) return true;
  const l = lessons[idx - 1];
  return Boolean(l && (l.kind === 'Python' || l.runnable === true));
}

function buildCurriculumHtml() {
  return structure.divisionNames.map((divName, divIdx) => {
    const divId = divIdx + 1;
    const courses = structure.programmeCourses.filter((c) => c.division === divId);
    const coursesHtml = courses.map((course) => {
      const modulesHtml = course.modules.map((modNum) => {
        const mod = structure.courseModules[modNum - 1];
        const entriesHtml = mod.ids.map((idx) => {
          const labBadge = isPythonLab(idx) ? '<span class="lab-badge">Py</span>' : '';
          const vlabBadge = (idx > 0 && lessons[idx - 1].visualLab) ? '<span class="vlab-badge-pill">Sim</span>' : '';
          const idAttr = idx === 0 ? ' id="currLessonStatus"' : '';
          return `<a class="lesson-entry live" href="${lessonHref(idx)}" data-curriculum-lesson="${idx}">` +
            `<span>${escapeHTML(lessonNumber(idx))}</span>` +
            `<strong>${escapeHTML(lessonTitle(idx))}</strong>` +
            `${vlabBadge}${labBadge}<span class="bm-badge" hidden aria-label="Bookmarked">★</span>` +
            `<small${idAttr}>Open →</small></a>`;
        }).join('');
        const openAttr = modNum === 1 ? ' open' : '';
        return `<details class="course-module"${openAttr}>` +
          `<summary class="module-title"><span>${String(mod.local).padStart(2, '0')}</span>${escapeHTML(mod.name)}` +
          `<small id="moduleStatus${mod.number}">${mod.ids.length} ${mod.ids.length === 1 ? 'lesson' : 'lessons'}</small>` +
          `<span class="module-chevron" aria-hidden="true">${discloseSvg}</span></summary>` +
          `${entriesHtml}</details>`;
      }).join('');

      const courseOpen = course.id === '1.1' ? ' open' : '';
      const courseDesc = course.summary
        ? `<p class="course-summary">${escapeHTML(course.summary)}</p>`
        : '';
      return `<details class="course-fold"${courseOpen} data-course-id="${escapeHTML(course.id)}">` +
        `<summary><span class="course-index">${escapeHTML(course.id)}</span><strong>${escapeHTML(course.title)}</strong>` +
        `<small id="courseStatus${course.id.replace('.', '-')}">${course.ids.length} lessons</small>` +
        `<span class="chev" aria-hidden="true">${discloseSvg}</span></summary>` +
        `<div class="module-list">${courseDesc}${modulesHtml}</div></details>`;
    }).join('');

    const divOpen = divId === 1 ? ' open' : '';
    const divDesc = (structure.divisionDescriptions && structure.divisionDescriptions[divIdx])
      ? `<p class="division-summary">${escapeHTML(structure.divisionDescriptions[divIdx])}</p>`
      : '';
    return `<details class="division"${divOpen}>` +
      `<summary><span class="div-num">0${divId}</span>` +
      `<span class="div-title"><strong>${escapeHTML(divName)}</strong><small>${courses.length} courses · core pathway</small></span>` +
      `<span class="div-state"></span>` +
      `<span class="chev" aria-hidden="true">${discloseSvg}</span></summary>` +
      `<div class="division-body">${divDesc}${coursesHtml}</div></details>`;
  }).join('');
}

function buildCourse1OutlineHtml() {
  const course1 = structure.programmeCourses[0];
  return course1.modules.map((modNum) => {
    const mod = structure.courseModules[modNum - 1];
    const links = mod.ids.map((idx) => {
      const active = idx === 0 ? ' active' : '';
      return `<a class="lesson-nav${active}" href="${lessonHref(idx)}" data-course-link="${idx}">` +
        `<span>${escapeHTML(lessonNumber(idx))}</span><span>${escapeHTML(lessonTitle(idx))}</span></a>`;
    }).join('');
    const open = modNum === 1 ? ' open' : '';
    return `<details class="outline-module"${open} data-outline-module="${mod.number}">` +
      `<summary>${String(mod.local).padStart(2, '0')} / ${escapeHTML(mod.name)}</summary>${links}</details>`;
  }).join('');
}

const style = read('src/workspace/styles/workspace.css').trim();
const body = read('src/workspace/templates/body.html')
  .replace('<!-- CURRICULUM_HTML -->', buildCurriculumHtml())
  .replace('<!-- COURSE_1_OUTLINE_HTML -->', buildCourse1OutlineHtml())
  .trim();

const syntaxJs = read('src/workspace/scripts/syntax.js');
const runnerJs = read('src/workspace/scripts/python-runner.js');
const visualLabsJs = read('src/workspace/scripts/visual-labs.js');
const portfolioJs = read('src/workspace/scripts/portfolio.js');
const coachJs = read('src/workspace/scripts/coach.js');
const projectsJs = read('src/workspace/scripts/projects.js');
const sandboxJs = read('src/workspace/scripts/sandbox.js');
const profileJs = read('src/workspace/scripts/profile.js');
const appJs = read('src/workspace/scripts/app.js');

const catalogLessonIds = [];
for (const l of catalog.lessons) catalogLessonIds[l.legacyIndex] = l.id;

const dataBlock = [
  `const more = ${JSON.stringify(lessons)};`,
  `const courseModules = ${JSON.stringify(structure.courseModules)};`,
  `const programmeCourses = ${JSON.stringify(structure.programmeCourses)};`,
  `const divisionNames = ${JSON.stringify(structure.divisionNames)};`,
  `const catalogLessonIds = ${JSON.stringify(catalogLessonIds)};`
].join('\n');

const script = `(()=>{\n'use strict';\n${syntaxJs}\n${dataBlock}\n${runnerJs}\n${visualLabsJs}\n${portfolioJs}\n${coachJs}\n${projectsJs}\n${sandboxJs}\n${profileJs}\n${appJs}\n})();`;

// Verify JS parses cleanly and all 102 catalog lessons are represented in body
new Function(script);
for (const l of catalog.lessons) {
  assert(body.includes(`data-curriculum-lesson="${l.legacyIndex}"`), `Missing curriculum link for legacyIndex ${l.legacyIndex}`);
}

const payload = { style, body, script };
const outPath = path.join(root, 'server/workspace.js');
fs.writeFileSync(outPath, `export default ${JSON.stringify(payload)};\n`, 'utf8');

// Emit authoritative server-side quiz answer keys for api/assessments.js
const lesson0Key = [
  { answer: 1, why: 'Quotation marks make this a string, even though its characters are digits.' },
  { answer: 2, why: 'Rebinding a changes only that name. b still refers to the original integer.' },
  { answer: 0, why: 'Both names refer to the same mutable list, so appending through x is visible through y.' }
];
const answerKeys = [
  lesson0Key,
  ...lessons.map((l) => l.quiz.map((q) => ({ answer: q[2], why: q[3] })))
];
assert.equal(answerKeys.length, 102, 'Expected 102 lesson answer keys');
fs.writeFileSync(
  path.join(root, 'server/answer-keys.js'),
  `export default ${JSON.stringify(answerKeys)};\n`,
  'utf8'
);

const sizeKb = (Buffer.byteLength(JSON.stringify(payload), 'utf8') / 1024).toFixed(1);
console.log(`Built server/workspace.js (${sizeKb} KB) & server/answer-keys.js (102 lessons verified).`);
