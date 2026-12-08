import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { siteFiles, siteMedia } from '../build-pages.mjs';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const app = await readFile(new URL('../app.js', import.meta.url), 'utf8');

test('the 3D studio has no standalone direct works entry', () => {
  assert.doesNotMatch(html, /直接看作品|直接查看作品|direct-works|portfolio-entry|href="works\.html"/);
  assert.match(html, /id="scene"/);
  assert.match(html, /id="error"/);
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

test('studio photographs render independently of mobile scene lighting', () => {
  assert.match(app, /screenMat=new THREE\.MeshBasicMaterial\(\{map:screenTexture,[^}]*toneMapped:false/);
  assert.match(app, /notebookSnapshot[\s\S]*?map\.colorSpace=THREE\.SRGBColorSpace;[\s\S]*?new THREE\.MeshBasicMaterial\(\{map,[^}]*toneMapped:false/);
  assert.match(app, /notebookPortrait[\s\S]*?new THREE\.MeshBasicMaterial\(\{map,alphaTest:\.35,side:THREE\.DoubleSide,toneMapped:false\}/);
});

test('studio entry animates from a distant framing to the normal camera view', () => {
  assert.match(app, /startupCameraPosition/);
  assert.match(app, /controls\.maxDistance=40/);
  assert.match(app, /moveCamera\(studioCameraPosition/);
  assert.match(app, /controls\.maxDistance=17/);
});

test('Pages workflow checks out LFS and deploys the curated package', async () => {
  const workflow = await readFile(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8');
  assert.match(workflow, /lfs:\s*true/);
  assert.match(workflow, /build-pages\.mjs/);
  assert.match(workflow, /upload-pages-artifact/);
  assert.match(workflow, /deploy-pages/);
});
