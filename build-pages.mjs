import { readdir, mkdir, copyFile, readFile, stat, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const outputArg = args.indexOf('--output');
export const outputDir = path.resolve(root, outputArg >= 0 ? args[outputArg + 1] : 'dist-pages');
export const siteMedia = [
  ...['butterfly','fanxiangyin','fight','laoda','liaozhai','nvzidangjia','scene1','scene2','scene3'].map(name => ({source:`assets/films/${name}.mp4`, output:`assets/films/${name}.mp4`, kind:'video'})),
  ...['depth','expression','multimodal','seedance'].map(name => ({source:`assets/notebook/${name}.mp4`, output:`assets/notebook/${name}.mp4`, kind:'video'})),
  {source:'assets/profile/headphones-audio.wav',output:'assets/profile/headphones-audio.mp3',kind:'audio'}
];

async function walk(folder) {
  const entries = await readdir(path.join(root, folder), { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const relative = path.posix.join(folder, entry.name);
    if (entry.isDirectory()) files.push(...await walk(relative));
    else if (/\.(?:png|jpe?g|svg|webp|avif|ttf|woff2?)$/i.test(entry.name) && relative !== 'assets/profile/resume.png') files.push(relative);
  }
  return files;
}

export const siteFiles = [
  'index.html','works.html','style.css','works.css','app.js','studio-boot.js',
  'craft.mjs','interaction.mjs','sections.mjs','soft-shadows.mjs','structure.mjs',
  'vendor/OrbitControls.js','vendor/RoundedBoxGeometry.js','vendor/three.module.js',
  ...await walk('assets'),
  ...siteMedia.map(item => item.output)
].filter((file,index,array) => array.indexOf(file) === index);

function run(command,args,opts={}) {
  const result = spawnSync(command,args,{cwd:root,encoding:'utf8',...opts});
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} failed:\n${result.stderr || result.stdout}`);
  return (result.stdout ?? '').trim();
}
function ffprobe(file) {
  return JSON.parse(run('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file]));
}
function noLfsPointer(file) {
  const data = requireBuffer(file);
  if (data.subarray(0,40).toString('utf8').startsWith('version https://git-lfs.github.com/spec/v1')) throw new Error(`LFS pointer found in publication input: ${file}`);
}
function requireBuffer(file) {
  return readFileSync(file);
}
function mp4FastStart(file) {
  const data = requireBuffer(file);
  let offset = 0;
  const types = [];
  while (offset + 8 <= data.length) {
    let size = data.readUInt32BE(offset);
    const type = data.toString('ascii',offset+4,offset+8);
    let header = 8;
    if (size === 1) { size = Number(data.readBigUInt64BE(offset+8)); header = 16; }
    if (size === 0) size = data.length-offset;
    if (!Number.isSafeInteger(size) || size < header || offset+size > data.length) throw new Error(`Invalid MP4 box in ${file}`);
    types.push(type);
    offset += size;
  }
  if (!(types.indexOf('moov') >= 0 && types.indexOf('mdat') >= 0 && types.indexOf('moov') < types.indexOf('mdat'))) throw new Error(`MP4 is not fast-start: ${file}`);
}
async function copyStaticFiles() {
  for (const relative of siteFiles.filter(file => !siteMedia.some(media => media.output === file))) {
    const source = path.join(root,relative);
    const target = path.join(outputDir,relative);
    await mkdir(path.dirname(target),{recursive:true});
    await copyFile(source,target);
  }
}
async function buildMedia() {
  for (const media of siteMedia) {
    const source = path.join(root,media.source);
    const target = path.join(outputDir,media.output);
    await mkdir(path.dirname(target),{recursive:true});
    const info = await stat(source);
    if (info.size < 1024) throw new Error(`Missing full media source (possibly LFS pointer): ${media.source}`);
    noLfsPointer(source);
    if (media.kind === 'video') {
      const sourceProbe = ffprobe(source);
      if (!sourceProbe.streams.some(stream => stream.codec_type === 'video')) throw new Error(`No decodable video stream: ${media.source}`);
      run('ffmpeg',['-hide_banner','-nostdin','-y','-v','error','-i',source,'-map','0:v:0','-map','0:a?','-vf',"scale=w='min(1280,iw)':h='min(720,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",'-c:v','libx264','-preset','veryfast','-crf','27','-maxrate','1250k','-bufsize','2500k','-pix_fmt','yuv420p','-c:a','aac','-b:a','96k','-ac','2','-movflags','+faststart','-max_muxing_queue_size','1024',target],{stdio:'inherit'});
      const outputProbe = ffprobe(target);
      const video = outputProbe.streams.find(stream => stream.codec_type === 'video');
      if (!video || video.codec_name !== 'h264') throw new Error(`H.264 validation failed: ${media.output}`);
      const audio = outputProbe.streams.find(stream => stream.codec_type === 'audio');
      if (audio && audio.codec_name !== 'aac') throw new Error(`AAC validation failed: ${media.output}`);
      mp4FastStart(target);
      run('ffmpeg',['-hide_banner','-nostdin','-v','error','-i',target,'-f','null','-'],{stdio:'inherit'});
    } else {
      run('ffmpeg',['-hide_banner','-nostdin','-y','-v','error','-i',source,'-map','0:a:0','-vn','-c:a','libmp3lame','-b:a','128k','-write_xing','1',target],{stdio:'inherit'});
      const outputProbe = ffprobe(target);
      if (!outputProbe.streams.some(stream => stream.codec_type === 'audio' && stream.codec_name === 'mp3')) throw new Error(`MP3 validation failed: ${media.output}`);
      run('ffmpeg',['-hide_banner','-nostdin','-v','error','-i',target,'-f','null','-'],{stdio:'inherit'});
    }
    console.log(`${media.source} -> ${media.output}: ${(await stat(target)).size} bytes`);
  }
}
async function validatePackage() {
  const html = await readFile(path.join(outputDir,'works.html'),'utf8');
  if (!/name="viewport"/.test(html) || /\sautoplay(?:\s|=|>)/i.test(html)) throw new Error('Mobile or user-controlled playback check failed');
  const files = await walkOutput(outputDir);
  const exactFiles = new Set(files);
  const textFiles = files.filter(file => !file.startsWith('vendor/') && /\.(?:html|css|js|mjs|json)$/i.test(file));
  for (const relative of textFiles) {
    const source = await readFile(path.join(outputDir,relative),'utf8');
    if (/file:\/\/|https?:\/\/(?:localhost|127\.0\.0\.1)|[A-Za-z]:\\/i.test(source)) throw new Error(`Local-only URL found in ${relative}`);
    if (/zxcen992|18859881783|resume\.png/i.test(source)) throw new Error(`Private contact or resume reference found in ${relative}`);
    const references = [...source.matchAll(/(?:src|href|poster)=["']([^"']+)["']/gi)].map(match => match[1]);
    if (relative.endsWith('.css')) references.push(...[...source.matchAll(/url\(["']?([^"')]+)["']?\)/gi)].map(match => match[1]));
    for (const reference of references) {
      if (reference.includes('${')) continue;
      if (/^(?:[a-z]+:|\/\/|#)/i.test(reference)) continue;
      const clean = reference.split(/[?#]/,1)[0].replace(/^\.\//,'');
      if (clean && !exactFiles.has(path.posix.normalize(path.posix.join(path.posix.dirname(relative),clean)))) throw new Error(`Missing or case-mismatched local reference in ${relative}: ${reference}`);
    }
  }
  let total = 0;
  for (const relative of files) {
    const data = requireBuffer(path.join(outputDir,relative));
    if (data.subarray(0,40).toString('utf8').startsWith('version https://git-lfs.github.com/spec/v1')) throw new Error(`LFS pointer in Pages artifact: ${relative}`);
    total += data.byteLength;
  }
  if (files.includes('assets/profile/resume.png')) throw new Error('Resume image must not be published');
  if (total > 950 * 1024 * 1024) throw new Error(`Pages package exceeds safe 950 MiB budget (${total} bytes)`);
  await writeFile(path.join(outputDir,'publication-manifest.json'),JSON.stringify({files:files.length,totalBytes:total,media:siteMedia.map(({source,output,kind})=>({source,output,kind}))},null,2));
  console.log(`Publication package: ${files.length} files, ${total} bytes`);
}
async function walkOutput(folder,prefix='') {
  const entries=await readdir(folder,{withFileTypes:true});
  const files=[];
  for(const entry of entries){const relative=path.posix.join(prefix,entry.name);if(entry.isDirectory())files.push(...await walkOutput(path.join(folder,entry.name),relative));else files.push(relative)}
  return files;
}

if (process.argv[1]?.endsWith('build-pages.mjs')) {
  await rm(outputDir,{recursive:true,force:true});
  await mkdir(outputDir,{recursive:true});
  const sources=[...siteFiles.filter(file=>!siteMedia.some(media=>media.output===file)),...siteMedia.map(media=>media.source)];
  for(const relative of sources){try{await stat(path.join(root,relative))}catch{throw new Error(`Required publication source missing: ${relative}`)}}
  await copyStaticFiles();
  await buildMedia();
  await validatePackage();
}
