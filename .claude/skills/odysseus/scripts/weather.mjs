#!/usr/bin/env node
// The real weather for a shoot day, or for a day in history, so the film shows the sky, the ground and the wind that were really there.
//   node scripts/weather.mjs <place or lat,lon> <YYYY-MM-DD> [--hours 6-20] [--json]
//        a place name is looked up first (the best match is used and named); "51.5,-0.12" skips the lookup
//        a date more than 5 days back comes from the archive (past weather, from 1940); the last 5 days, today and up to
//        15 days ahead come from the forecast. Prints an hourly table (temperature, cloud, rain, wind and its direction,
//        the weather in words), sunrise and sunset, and two plain lines for the film: the light and the conditions to show.
//        --hours 6-20 picks the hours shown (default 6-20); --json prints the data as JSON instead of the table
//   node scripts/weather.mjs test        self-check (no network)
// ODYSSEUS_WEATHER_FIXTURE=<folder> reads geocode.json, archive.json and forecast.json from that folder instead of the network.
// Data: Open-Meteo (free, no key). Free for non-commercial use only: a channel that earns money needs their paid plan or
// must check their terms. The licence line is printed on every run and kept in --json.
// Built from: cmer81/open-meteo-mcp (MIT), the idea of asking Open-Meteo's archive, forecast and geocoding APIs for a
// place and a day; our own code, written for film light and conditions.
import './oops.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const LICENCE = 'Open-Meteo: free for non-commercial use; a channel that earns money needs their paid plan or must check their terms (open-meteo.com/en/terms). Weather data credit: Open-Meteo.';
const HOURLY = 'temperature_2m,cloud_cover,precipitation,wind_speed_10m,wind_direction_10m,weather_code';
class Use extends Error { constructor(m, code = 1) { super(m); this.exit = code } }

// WMO weather codes in plain words
const CODES = { 0: 'clear sky', 1: 'mainly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'fog', 48: 'freezing fog', 51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle',
  56: 'freezing drizzle', 57: 'heavy freezing drizzle', 61: 'light rain', 63: 'rain', 65: 'heavy rain', 66: 'freezing rain', 67: 'heavy freezing rain',
  71: 'light snow', 73: 'snow', 75: 'heavy snow', 77: 'snow grains', 80: 'light showers', 81: 'showers', 82: 'violent showers', 85: 'snow showers',
  86: 'heavy snow showers', 95: 'thunderstorm', 96: 'thunderstorm with hail', 99: 'thunderstorm with heavy hail' };
export const codeWord = c => c == null ? 'no data' : CODES[c] || `code ${c}`;
export const compass = d => d == null ? '' : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(((d % 360) + 360) % 360 / 45) % 8];
const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hhmm = s => (String(s).split('T')[1] || '').slice(0, 5);
const mins = s => { const [h, m] = hhmm(s).split(':').map(Number); return h * 60 + m };
const clock = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

export function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
  const d = m && new Date(+m[1], +m[2] - 1, +m[3]);
  if (!d || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[3]) throw new Use(`"${s}" is not a real date: write it as YYYY-MM-DD, for example 1969-07-20`);
  return d;
}
// which API answers this day: archive (more than 5 days back), forecast (the last 5 days to 15 days ahead)
export function pickApi(date, today = new Date()) {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate()), days = Math.round((date - t) / 864e5);
  if (date < new Date(1940, 0, 1)) throw new Use('Open-Meteo has weather from 1940 on: pick a date from 1940-01-01', 2);
  if (days > 15) throw new Use(`That day is ${days} days ahead: the forecast reaches 15 days, so ask again nearer the shoot (within 16 days)`, 2);
  return days < -5 ? 'archive' : 'forecast';
}
export function parseHours(s) {
  const m = /^(\d{1,2})-(\d{1,2})$/.exec(String(s));
  if (!m || +m[1] > +m[2] || +m[2] > 23) throw new Use('--hours takes two hours of the day, like 6-20');
  return [+m[1], +m[2]];
}
export const parsePlace = s => { const m = /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/.exec(s); return m ? { lat: +m[1], lon: +m[2] } : null };

export function urls(api, lat, lon, date) {
  const base = api === 'archive' ? 'https://archive-api.open-meteo.com/v1/archive' : 'https://api.open-meteo.com/v1/forecast';
  return `${base}?latitude=${lat}&longitude=${lon}&start_date=${date}&end_date=${date}&hourly=${HOURLY}&daily=sunrise,sunset&timezone=auto`;
}

// the hours of the day in the range, from an Open-Meteo reply
export function hoursOf(j, date, [from, to]) {
  const h = j.hourly || {}, out = [];
  (h.time || []).forEach((t, i) => { const hr = +hhmm(t).slice(0, 2); if (t.startsWith(date) && hr >= from && hr <= to) out.push({
    time: hhmm(t), temp: h.temperature_2m?.[i], cloud: h.cloud_cover?.[i], rain: h.precipitation?.[i], wind: h.wind_speed_10m?.[i],
    dir: h.wind_direction_10m?.[i], code: h.weather_code?.[i], weather: codeWord(h.weather_code?.[i]) }) });
  return out;
}
const sky = c => c == null ? null : c <= 25 ? 'clear' : c >= 75 ? 'overcast' : 'broken';
// one plain line about the light: what a camera sees through the day
export function lightLine(hours, sunrise, sunset) {
  const sr = sunrise ? mins(sunrise) : 0, ss = sunset ? mins(sunset) : 24 * 60;
  const day = hours.filter(h => { const m = mins('T' + h.time); return m + 60 > sr && m < ss && h.cloud != null });
  if (!day.length) return hours.length ? 'dark: the sun is down for these hours (street light, moon or practical lamps only)' : 'no data for these hours';
  const runs = [];
  for (const h of day) { const k = sky(h.cloud); if (runs.length && runs[runs.length - 1].k === k) runs[runs.length - 1].to = h.time; else runs.push({ k, from: h.time, to: h.time }) }
  const low = Math.max(ss - 90, sr), lowTxt = sunset && mins('T' + day[day.length - 1].time) + 60 > low ? `, low sun after ${clock(low)}` : '';
  const say = { overcast: 'overcast, flat light', clear: 'clear, hard sun', broken: 'broken cloud, the sun comes and goes' };
  if (runs.length === 1) return runs[0].k === 'overcast' ? 'overcast, flat light all day' : runs[0].k === 'clear' ? `clear${lowTxt || ', hard sun all day'}` : `broken cloud, the sun comes and goes all day${lowTxt}`;
  const last = runs[runs.length - 1];
  return runs.map(r => `${say[r.k]} ${r.from}-${r.to}`).join(', then ') + (last.k === 'clear' ? lowTxt : '');
}
// one plain line about what the ground, the air and the trees look like
export function conditionsLine(hours) {
  const v = k => hours.map(h => h[k]).filter(x => x != null), sum = a => a.reduce((x, y) => x + y, 0);
  const rain = sum(v('rain')), wind = Math.max(0, ...v('wind')), codes = v('code'), temps = v('temp'), out = [];
  const snow = codes.some(c => (c >= 71 && c <= 77) || c === 85 || c === 86);
  if (snow) out.push('snow falling, snow on roofs and ground');
  else if (rain >= 0.2 || codes.some(c => c >= 51 && c <= 67 || c >= 80)) out.push(`wet ground and puddles, rain on glass (${rain.toFixed(1)} mm)`);
  if (codes.some(c => c === 95 || c === 96 || c === 99)) out.push('thunder, dark sky');
  if (codes.some(c => c === 45 || c === 48)) out.push('mist or fog, the background fades');
  if (wind >= 30) out.push(`strong wind: trees bend, hair and clothes blow (up to ${Math.round(wind)} km/h)`);
  else if (wind >= 15) out.push(`wind in the trees, flags and loose hair move (up to ${Math.round(wind)} km/h)`);
  if (temps.length && Math.min(...temps) <= 4) out.push('cold: breath shows, coats on');
  if (temps.length && Math.max(...temps) >= 32) out.push('hot: sweat, people keep to the shade');
  if (!out.length) out.push(wind < 8 ? 'dry ground, still air' : 'dry ground, a light breeze');
  return out.join('; ');
}

async function get(name, url) {
  const fx = process.env.ODYSSEUS_WEATHER_FIXTURE;
  if (fx) { const f = path.join(fx, name + '.json'); if (!fs.existsSync(f)) throw new Use(`The fixture folder has no ${name}.json (ODYSSEUS_WEATHER_FIXTURE=${fx})`); return JSON.parse(fs.readFileSync(f, 'utf8')) }
  let r;
  try { r = await fetch(url, { signal: AbortSignal.timeout(20000) }) } catch { throw new Use(`Could not reach Open-Meteo (${name}): check the internet and try again, or set ODYSSEUS_WEATHER_FIXTURE=<folder> to use saved replies`) }
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Use(`Open-Meteo refused the ${name} request: ${j.reason || r.status}. Try again later`);
  return j;
}

export async function weather(place, dateStr, hoursStr = '6-20') {
  const date = parseDate(dateStr), api = pickApi(date), range = parseHours(hoursStr);
  let at = parsePlace(place), name;
  if (at) name = `${at.lat}, ${at.lon}`;
  else {
    const g = await get('geocode', `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(place)}&count=1&language=en&format=json`), r = g.results && g.results[0];
    if (!r) throw new Use(`No place called "${place}" was found: try the town and country, or give lat,lon`);
    at = { lat: r.latitude, lon: r.longitude }; name = [r.name, r.admin1, r.country].filter(Boolean).join(', ');
  }
  const j = await get(api, urls(api, at.lat, at.lon, dateStr)), hours = hoursOf(j, dateStr, range);
  const di = (j.daily?.time || []).indexOf(dateStr), sunrise = di >= 0 ? j.daily.sunrise?.[di] : null, sunset = di >= 0 ? j.daily.sunset?.[di] : null;
  if (!hours.length || hours.every(h => h.cloud == null && h.temp == null)) throw new Use(`Open-Meteo has no weather yet for ${dateStr} there: for the last few days try again tomorrow`, 2);
  return { place: name, lat: at.lat, lon: at.lon, date: dateStr, source: api, timezone: j.timezone || '', sunrise: sunrise && hhmm(sunrise), sunset: sunset && hhmm(sunset),
    hours, light: lightLine(hours, sunrise, sunset), conditions: conditionsLine(hours), licence: LICENCE };
}

export function table(w) {
  const n = x => x == null ? '-' : String(Math.round(x * 10) / 10);
  const rows = [['time', 'temp C', 'cloud %', 'rain mm', 'wind km/h', 'weather'], ...w.hours.map(h => [h.time, n(h.temp), n(h.cloud), n(h.rain), h.wind == null ? '-' : `${Math.round(h.wind)} ${compass(h.dir)}`, h.weather])];
  const wid = rows[0].map((_, c) => Math.max(...rows.map(r => r[c].length)));
  return rows.map(r => r.map((x, c) => x.padEnd(wid[c])).join('  ').trimEnd()).join('\n');
}
export const report = w => [
  `${w.place}, ${w.date} (${w.source === 'archive' ? 'Open-Meteo archive: the weather that happened' : 'Open-Meteo forecast'}${w.timezone ? ', local time ' + w.timezone : ''})`,
  `Sunrise ${w.sunrise || '-'}   Sunset ${w.sunset || '-'}`, '', table(w), '',
  `Light: ${w.light}`, `Show: ${w.conditions}`, '', w.licence].join('\n');

async function selfTest() {
  const ok = (t, c) => { if (!c) throw new Use('weather self-check failed: ' + t) };
  ok('date', ymd(parseDate('1969-07-20')) === '1969-07-20');
  let threw = 0; try { parseDate('2020-02-30') } catch { threw++ } ok('bad date', threw === 1);
  const t = new Date(2026, 11, 10);
  ok('archive', pickApi(new Date(2026, 10, 1), t) === 'archive'); ok('forecast', pickApi(new Date(2026, 11, 20), t) === 'forecast');
  ok('recent past is forecast', pickApi(new Date(2026, 11, 8), t) === 'forecast');
  try { pickApi(new Date(2027, 0, 30), t); ok('too far', false) } catch (e) { ok('too far', e.exit === 2) }
  ok('place', parsePlace('51.5,-0.12').lon === -0.12 && parsePlace('London') === null);
  ok('compass', compass(45) === 'NE' && compass(350) === 'N');
  const mk = (cloud, extra = {}) => [...Array(15).keys()].map(i => ({ time: `${pad(i + 6)}:00`, cloud: typeof cloud === 'function' ? cloud(i) : cloud, temp: 12, rain: 0, wind: 5, code: 0, ...extra }));
  ok('overcast', lightLine(mk(90), 'x T06:30', 'x T20:00') === 'overcast, flat light all day');
  ok('clear', lightLine(mk(5), 'x T06:30', 'x T20:00') === 'clear, low sun after 18:30');
  ok('mixed', /^clear, hard sun 06:00-.*then overcast/.test(lightLine(mk(i => i < 5 ? 5 : 90), 'x T05:30', 'x T20:00')));
  ok('rain', /wet ground/.test(conditionsLine(mk(90, { rain: 1, code: 63 }))));
  ok('snow', /snow/.test(conditionsLine(mk(90, { code: 73, temp: -2 }))) && /breath/.test(conditionsLine(mk(90, { code: 73, temp: -2 }))));
  ok('calm', conditionsLine(mk(10)) === 'dry ground, still air');
  ok('url', /archive-api.*start_date=1969-07-20.*timezone=auto/.test(urls('archive', 1, 2, '1969-07-20')));
  ok('licence', /non-commercial/.test(LICENCE));
  console.log('weather self-check passed');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const a = process.argv.slice(2), json = a.includes('--json'), hi = a.indexOf('--hours');
    const hours = hi >= 0 ? a[hi + 1] : '6-20', pos = a.filter((x, i) => !x.startsWith('--') && !(hi >= 0 && i === hi + 1));
    if (pos[0] === 'test') await selfTest();
    else {
      if (pos.length < 2) throw new Use('node scripts/weather.mjs <place or lat,lon> <YYYY-MM-DD> [--hours 6-20] [--json]');
      const w = await weather(pos[0], pos[1], hours);
      console.log(json ? JSON.stringify(w, null, 2) : report(w));
    }
  } catch (e) {
    if (!(e instanceof Use)) throw e;
    console.error(e.message); process.exit(e.exit);
  }
}
