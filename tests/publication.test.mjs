import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { siteFiles, siteMedia } from '../build-pages.mjs';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const app = await readFile(new URL('../app.js', import.meta.url), 'utf8');

test('startup and WebGL failure both expose the direct works entry', () => {
  assert.match(html, /href="works\.html"[^>]*class="direct-works"|class="direct-works"[^>]*href="works\.html"/);
  assert.match(html, /scene-error[\s\S]*?href="works\.html"/);
});

test('the standalone works page has user-controlled, inline mobile media', async () => {
  const works = await readFile(new URL('../works.html', import.meta.url), 'utf8');
  assert.match(works, /viewport/);
  assert.match(works, /实验笔记/);
  assert.match(works, /controls[^>]*playsinline|playsinline[^>]*controls/);
  assert.match(works, /<audio[^>]*controls/);
  assert.doesNotMatch(works, /\sautoplay(?:\s|=|>)/i);
});

test('the publication manifest includes supported media and excludes unsafe assets', () => {
  assert.equal(siteMedia.filter(asset => asset.source.endsWith('.mp4')).length, 12);
  assert.ok(!siteMedia.some(asset => asset.source.endsWith('liaozhai.mp4')));
  assert.equal(siteMedia.filter(asset => asset.source.endsWith('.wav')).length, 1);
  assert.ok(siteFiles.includes('works.html'));
  assert.ok(!siteFiles.includes('assets/profile/resume.png'));
  assert.ok(siteFiles.every(file => !file.startsWith('.github/') && !file.startsWith('tests/')));
});

test('selecting a film never starts playback without the visitor pressing play', () => {
  assert.doesNotMatch(app, /filmPlayer\.play\s*\(/);
  assert.match(app, /headphonesAudio\.play\s*\(/);
});

test('Pages workflow checks out LFS and deploys the curated package', async () => {
  const workflow = await readFile(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8');
  assert.match(workflow, /lfs:\s*true/);
  assert.match(workflow, /build-pages\.mjs/);
  assert.match(workflow, /upload-pages-artifact/);
  assert.match(workflow, /deploy-pages/);
});
