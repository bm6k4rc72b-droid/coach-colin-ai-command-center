// Optional ffmpeg filters: drawtext (freetype), subtitles and ass (libass), zscale (zimg). Some builds leave them out
// (Homebrew's on a Mac has none of them), so every script asks here before it uses one, and has a way without it.
// ODYSSEUS_FFMPEG_AS=mac makes this ffmpeg answer like Homebrew's, so a Windows or Linux machine can test the Mac road
// before a push (tools/ready.mjs --full does); ODYSSEUS_NO_DRAWTEXT=1 turns off drawtext alone.
import { spawnSync } from 'node:child_process';
let list;
const MAC_LEAVES_OUT = ['drawtext', 'subtitles', 'ass', 'zscale'];
export const ffmpegHas = name => {
  if (process.env.ODYSSEUS_FFMPEG_AS === 'mac' && MAC_LEAVES_OUT.includes(name)) return false;
  if (name === 'drawtext' && process.env.ODYSSEUS_NO_DRAWTEXT === '1') return false;
  if (list === undefined) list = String(spawnSync('ffmpeg', ['-hide_banner', '-filters'], { encoding: 'utf8' }).stdout || '');
  return new RegExp(`\\b${name}\\b`).test(list);
};
// The same question for encoders: Homebrew's ffmpeg is also built without libwebp, so it cannot write a WebP picture
let encoders;
const MAC_CANNOT_WRITE = ['libwebp', 'libwebp_anim'];
export const ffmpegWrites = name => {
  if (process.env.ODYSSEUS_FFMPEG_AS === 'mac' && MAC_CANNOT_WRITE.includes(name)) return false;
  if (encoders === undefined) encoders = String(spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' }).stdout || '');
  return new RegExp('^\\s*[A-Z.]{6}\\s+' + name + '\\s', 'm').test(encoders);
};
// Review sheets label their frames with drawtext; without it label() gives nothing, so the sheet is still made, only unlabelled.
let told = false;
export const hasDrawtext = () => {
  const has = ffmpegHas('drawtext');
  if (!has && !told) { told = true; console.error('Note: this ffmpeg has no drawtext filter, so the sheets come out without their labels. An ffmpeg built with libfreetype adds them (on a Mac: brew install ffmpeg-full).'); }
  return has;
};
export const label = f => hasDrawtext() ? ',' + f : ''; // ",drawtext=..." to append to a filter chain, or nothing
