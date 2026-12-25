#!/usr/bin/env node
// Real Earth data for map and globe shots: earthquakes, natural events (wildfires, volcanoes, storms), the ISS, the aurora,
// flights and fires as GeoJSON points; the long-term series an explainer quotes (CO2, global temperature, sea ice, sea level,
// Kp) as CSV or JSON; and a NASA GIBS satellite picture of one day. Free, no keys. Every fetch writes <out>.source.txt with
// the provider's licence, whether commercial use is allowed (yes / no / unclear, from the provider's own terms page) and the
// credit line for the video description.
//   node scripts/earthdata.mjs feeds
//        the table of feeds: name, provider, what it is, commercial use, credit line (and the ones not in this tool, and why)
//   node scripts/earthdata.mjs fetch <feed> --out data.geojson [--from 2026-12-01 --to 2026-12-08] [--bbox west,south,east,north]
//        [--min <magnitude or size>] [--limit 2000] [--category wildfires|volcanoes|severeStorms]
//        point feeds write GeoJSON (time, value, name); series feeds write CSV (or JSON when --out ends .json), with --from/--to
//        as a year or a date. Feeds that only know "now" (iss, aurora, flights, fires) refuse a date range and say so.
//   node scripts/earthdata.mjs fetch gibs <layer> --date 2026-12-08 [--bbox west,south,east,north] [--size 1920x960] --out x.png
//        a satellite picture of that day from NASA GIBS (true-color, night, night-lights, clouds, rain, or any GIBS layer id),
//        in plain lon/lat (equirectangular), so "points --bbox" with the same box lays dots exactly on it.
//   node scripts/earthdata.mjs points data.geojson --out shot.json [--size 1920x1080] [--projection equirect|ortho]
//        [--bbox west,south,east,north] [--lon 30 --lat 20] [--radius <px>]
//        each point's pixel in the frame (x right, y down) with its value, time and name; ortho is a globe facing lon/lat
//        (radius 45% of the short side) and points on the far side are hidden, not drawn.
//   node scripts/earthdata.mjs page <data.geojson|data.csv> --out <folder> [--projection ortho|equirect] [--look ink|night|paper]
//        [--size 1920x1080] [--seconds 12]
//        <folder>/film.html, an interactive film page with the data inside it: points become dots sized by value on a plain
//        globe or map, revealed in time order; a series becomes a line drawn along time. The credit line from .source.txt is
//        on the page. It keeps the film contract (window.film = { seconds, ready, draw(t) }) for render.mjs, plus
//        window.film.params (globe lon/lat, spin, min value, from/to dates, projection, look, all live) and window.film.set({...}).
//   node scripts/earthdata.mjs test   self-check (no network)
// ODYSSEUS_EARTH_FIXTURE=<folder> reads <folder>/<feed file> (quakes.json, events.json, co2.csv, gibs.png ...) instead of the
// network, for tests and offline work. Errors are one line: exit 1 for a wrong command or flag, 2 for a refused one or a
// provider that did not answer.
// The data belongs to each provider under its own terms (see feeds and each .source.txt); this tool only fetches and reshapes it.
// Built from: JoaoMRB/EarthLive (MIT), its list of keyless public feeds and how it reads them (commit a5322390f8f84fbf86d97d80dba75fa2aff8614a);
// Hotragn/HotEARTH (MIT), its long-term series and GIBS route (commit 8740aa745441c2c1d36b1e6d7f85b55cf7ecaf31). Ideas only, our own code.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { decodePng, encodePng } from './terrain.mjs';

export class Use extends Error { constructor(m, code = 1) { super(m); this.code = code } }
const UA = { 'User-Agent': 'odysseus-earthdata' };

// ---------- the feeds, with their terms as read on the providers' own pages (2026-12-11) ----------
const NWS = 'https://www.weather.gov/disclaimer';
export const FEEDS = {
  quakes: { kind: 'points', file: 'quakes.json', provider: 'USGS', what: 'earthquakes, any date range (FDSN event API)', min: 'magnitude',
    url: 'https://earthquake.usgs.gov/fdsnws/event/1/query', licence: 'US public domain ("USGS-authored or produced data and information are considered to be in the U.S. Public Domain")',
    commercial: 'yes', credit: 'Credit: U.S. Geological Survey', terms: 'https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits',
    limits: 'no key; up to 20000 results a query (limit); USGS asks apps that only show recent quakes to use its real-time GeoJSON feeds' },
  events: { kind: 'points', file: 'events.json', provider: 'NASA EONET', what: 'natural events: wildfires, volcanoes, storms (with tracks), ice, floods', min: 'event size (acres, knots ...)',
    url: 'https://eonet.gsfc.nasa.gov/api/v3/events', licence: 'no licence named; "for visualization and general information purposes only", not official extents',
    commercial: 'unclear', credit: 'Natural events: NASA Earth Observatory Natural Event Tracker (EONET)', terms: 'https://eonet.gsfc.nasa.gov/what-is-eonet (NASA data policy page refused to load: https://www.earthdata.nasa.gov/engage/open-data-services-software-policies/data-use-guidance)',
    limits: 'no key; no rate limit stated', alt: 'for earthquakes use the quakes feed (USGS, public domain); no confirmed open alternative for fires, volcanoes or storms' },
  iss: { kind: 'points', file: 'iss.json', provider: 'wheretheiss.at (open-notify.org as a fallback)', what: 'where the ISS is now', now: true, min: '-',
    url: 'https://api.wheretheiss.at/v1/satellites/25544', fallback: 'http://api.open-notify.org/iss-now.json', licence: 'no licence or terms stated on the developer page',
    commercial: 'unclear', credit: 'ISS position: wheretheiss.at', terms: 'https://wheretheiss.at/w/developer (open-notify.org terms page did not load)',
    limits: 'no key; about 1 request a second', alt: 'no confirmed open alternative' },
  aurora: { kind: 'points', file: 'aurora.json', provider: 'NOAA SWPC', what: 'aurora oval now: OVATION chance of visible aurora on a 1-degree grid', now: true, min: 'chance in % (default 10)',
    url: 'https://services.swpc.noaa.gov/json/ovation_aurora_latest.json', licence: 'US public domain: SWPC is part of the National Weather Service and its site links the NWS disclaimer ("in the public domain ... may be used without charge for any lawful purpose")',
    commercial: 'yes', credit: 'Aurora forecast: NOAA Space Weather Prediction Center', terms: `${NWS} (linked from https://www.spaceweather.gov/; SWPC's own disclaimer page is gone)`,
    limits: 'no key; NWS asks to fetch only what you need and retry no faster than once a minute' },
  flights: { kind: 'points', file: 'flights.json', provider: 'OpenSky Network', what: 'aircraft in the air now (anonymous: now only, 10 s steps)', now: true, min: 'altitude in metres',
    url: 'https://opensky-network.org/api/states/all', licence: 'the API is "for research and non-commercial purposes"; commercial use needs a deal with OpenSky',
    commercial: 'no', credit: 'Flights: The OpenSky Network, https://opensky-network.org', terms: 'https://openskynetwork.github.io/opensky-api/ (its terms page https://opensky-network.org/about/terms-of-use refused to load)',
    limits: 'anonymous 400 credits a day; a whole-world query costs 4, a box under 25 square degrees costs 1', alt: 'no confirmed open alternative (the airplanes.live and adsb.lol terms could not be read); draw your own route lines instead' },
  fires: { kind: 'points', file: 'fires.csv', provider: 'NASA FIRMS', what: 'active fires seen by NOAA-20 VIIRS in the last 24 hours (public CSV, no key)', now: true, min: 'fire power in MW (frp)',
    url: 'https://firms.modaps.eosdis.nasa.gov/data/active_fire/noaa-20-viirs-c2/csv/J1_VIIRS_C2_Global_24h.csv', licence: 'no licence named on the FIRMS pages',
    commercial: 'unclear', credit: 'Fire data: NASA FIRMS (Fire Information for Resource Management System)', terms: 'https://firms.modaps.eosdis.nasa.gov/api/ (the FIRMS FAQ refused to load)',
    limits: 'the 24 h CSV needs no key (about 7 MB); the area API needs a free MAP_KEY, 5000 transactions per 10 minutes', alt: 'no confirmed open alternative' },
  co2: { kind: 'series', file: 'co2.csv', provider: 'NOAA GML', what: 'CO2 at Mauna Loa, monthly mean ppm, since March 1958', units: 'ppm',
    url: 'https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.csv', licence: 'US public domain: "may be used freely by the public" (GML disclaimer); the file asks for fair credit',
    commercial: 'yes', credit: 'Data: NOAA Global Monitoring Laboratory (Dr. Xin Lan) and Scripps Institution of Oceanography (Dr. Ralph Keeling)', terms: 'https://gml.noaa.gov/about/disclaimer.html , https://gml.noaa.gov/ccgg/trends/data.html',
    limits: 'no key; no limit stated' },
  'temp-gistemp': { kind: 'series', file: 'temp-gistemp.csv', provider: 'NASA GISS', what: 'global temperature anomaly, monthly, since 1880 (vs 1951-1980)', units: 'degC',
    url: 'https://data.giss.nasa.gov/gistemp/tabledata_v4/GLB.Ts+dSST.csv', licence: 'no licence named; asks to cite the page and Lenssen et al. 2024',
    commercial: 'unclear', credit: "Temperature: NASA's Goddard Institute for Space Studies (GISTEMP v4)", terms: 'https://data.giss.nasa.gov/gistemp/',
    limits: 'no key; no limit stated', alt: 'use temp-hadcrut (Met Office HadCRUT5, Open Government Licence v3, commercial use allowed)' },
  'temp-hadcrut': { kind: 'series', file: 'temp-hadcrut.csv', provider: 'UK Met Office', what: 'global temperature anomaly, yearly, since 1850 (vs 1850-1900), with its uncertainty', units: 'degC',
    url: 'https://climate.metoffice.cloud/formatted_data/gmt_HadCRUT5.csv', licence: 'Crown copyright, Open Government Licence v3',
    commercial: 'yes', credit: 'HadCRUT5 data © British Crown Copyright, Met Office, provided under the Open Government Licence v3 (Morice et al. 2021)', terms: 'https://www.metoffice.gov.uk/hadobs/hadcrut5/terms_and_conditions.html',
    limits: 'no key; no limit stated' },
  'seaice-north': { kind: 'series', file: 'seaice-north.csv', provider: 'NSIDC', what: 'Arctic sea ice extent, daily, since October 1978', units: 'million km2',
    url: 'https://noaadata.apps.nsidc.org/NOAA/G02135/north/daily/data/N_seaice_extent_daily_v4.0.csv', licence: 'cite the data set as a condition of use; some NSIDC data carry non-commercial terms in their own documentation',
    commercial: 'unclear', credit: 'Sea ice: Fetterer, F. et al. (2025). Sea Ice Index (G02135, Version 4). NSIDC. doi:10.7265/a98x-0f50', terms: 'https://nsidc.org/data/g02135/versions/4 , https://nsidc.org/data/data-policies',
    limits: 'no key; no limit stated', alt: 'no confirmed open alternative' },
  'seaice-south': { kind: 'series', file: 'seaice-south.csv', provider: 'NSIDC', what: 'Antarctic sea ice extent, daily, since October 1978', units: 'million km2',
    url: 'https://noaadata.apps.nsidc.org/NOAA/G02135/south/daily/data/S_seaice_extent_daily_v4.0.csv', licence: 'cite the data set as a condition of use; some NSIDC data carry non-commercial terms in their own documentation',
    commercial: 'unclear', credit: 'Sea ice: Fetterer, F. et al. (2025). Sea Ice Index (G02135, Version 4). NSIDC. doi:10.7265/a98x-0f50', terms: 'https://nsidc.org/data/g02135/versions/4 , https://nsidc.org/data/data-policies',
    limits: 'no key; no limit stated', alt: 'no confirmed open alternative' },
  sealevel: { kind: 'series', file: 'sealevel.csv', provider: 'NOAA Laboratory for Satellite Altimetry', what: 'global mean sea level from satellites, about every 10 days, since 1992 (mm)', units: 'mm',
    url: 'https://www.star.nesdis.noaa.gov/socd/lsa/SeaLevelRise/slr/slr_sla_gbl_free_ref_90.csv', licence: 'free to users who follow the LSA data policy; experimental, not an official NOAA product',
    commercial: 'unclear', credit: 'Altimetry data are provided by the NOAA Laboratory for Satellite Altimetry.', terms: 'https://www.star.nesdis.noaa.gov/socd/lsa/SeaLevelRise/LSA_productspolicy.php',
    limits: 'no key; no limit stated', alt: "no confirmed open alternative (NASA's own sea level series states no licence either)" },
  kp: { kind: 'series', file: 'kp.json', provider: 'NOAA SWPC', what: 'planetary Kp index (geomagnetic storms), every 3 hours, the last week', units: 'Kp',
    url: 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json', licence: 'US public domain (NWS disclaimer, linked from the SWPC site)',
    commercial: 'yes', credit: 'Kp index: NOAA Space Weather Prediction Center', terms: `${NWS} (linked from https://www.spaceweather.gov/)`,
    limits: 'no key; NWS asks to retry no faster than once a minute' },
  gibs: { kind: 'image', file: 'gibs.png', provider: 'NASA GIBS', what: 'satellite picture of one day: true-color, night, night-lights, clouds, rain, or any GIBS layer',
    url: 'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi', licence: 'no licence named; "NASA promotes full and open sharing of data"',
    commercial: 'unclear', credit: "We acknowledge the use of imagery provided by services from NASA's Global Imagery Browse Services (GIBS), part of NASA's ESDIS.", terms: 'https://nasa-gibs.github.io/gibs-api-docs/ (the NASA data policy page refused to load)',
    limits: 'no key; no request limit stated', alt: 'no confirmed open alternative' },
};
export const NOT_HERE = [
  ['wind', 'NOAA GFS (NOMADS)', 'GFS comes only as GRIB2 with complex packing and spatial differencing: reading it needs a binary GRIB2 decoder (EarthLive carries one, about 200 lines), more than this tool should hold. Terms: US public domain (https://www.weather.gov/disclaimer).'],
  ['rotation', 'IERS (Earth rotation, day length)', 'keyless, but its terms pages could not be read (https://www.iers.org/IERS/EN/DataProducts/ gave 404), so it is left out until they can be checked.'],
];
// GIBS layers by a short name; any other GIBS layer id works as is. SNPP and Terra true colour came back blank in December 2026.
export const GIBS_LAYERS = {
  'true-color': ['VIIRS_NOAA20_CorrectedReflectance_TrueColor', 'the day as NOAA-20 saw it: clouds, snow, smoke'],
  night: ['VIIRS_NOAA20_DayNightBand_At_Sensor_Radiance', 'that night as NOAA-20 saw it (moonlight and clouds included)'],
  'night-lights': ['VIIRS_Black_Marble', 'cloud-free city lights, a 2016 composite (the date is fixed at 2016-01-01)', '2016-01-01'],
  clouds: ['VIIRS_NOAA20_Cloud_Top_Height_Day', 'cloud top height, daytime, coloured'],
  rain: ['IMERG_Precipitation_Rate', 'GPM IMERG rain and snow rate (about 2 days behind)'],
};

// ---------- flags and checks ----------
const today = () => new Date().toISOString().slice(0, 10);
export function parseDay(s, flag) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s)), d = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (!m || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) throw new Use(`${flag} ${s} is not a date: give it as YYYY-MM-DD, like 2026-12-01`);
  return m[0];
}
// --from/--to: a range of days; point feeds want dates, series also take a bare year (from = 1 January, to = 31 December)
export function dateRange(o, { years = false, maxTo = today() } = {}) {
  const one = (v, flag, end) => v === undefined ? null : years && /^\d{4}$/.test(v) ? `${v}-${end ? '12-31' : '01-01'}` : parseDay(v, flag);
  const from = one(o.from, '--from', false), to = one(o.to, '--to', true);
  if (from && to && from > to) throw new Use(`--from ${o.from} is after --to ${o.to}: put the earlier date first`);
  if (from && from > maxTo) throw new Use(`--from ${o.from} is in the future: the newest data is from ${maxTo}`);
  return { from, to };
}
export function parseBbox(s) {
  const v = String(s).split(',').map(Number);
  if (v.length !== 4 || v.some(x => !Number.isFinite(x)) || Math.abs(v[0]) > 180 || Math.abs(v[2]) > 180 || Math.abs(v[1]) > 90 || Math.abs(v[3]) > 90 || v[1] >= v[3] || v[0] === v[2])
    throw new Use(`--bbox ${s} is not a box: west,south,east,north in degrees, like -30,30,45,72 (west may be more than east to cross the 180th meridian)`);
  return v;
}
export const inBox = ([w, s, e, n], lon, lat) => lat >= s && lat <= n && (w <= e ? lon >= w && lon <= e : lon >= w || lon <= e);
export const parseSize = (s, flag = '--size') => { const m = /^(\d+)x(\d+)$/.exec(String(s)); if (!m || +m[1] < 16 || +m[2] < 16 || +m[1] > 8192 || +m[2] > 8192) throw new Use(`${flag} ${s} is not a size: width x height in pixels, like 1920x1080`); return [+m[1], +m[2]] };
const num = (v, flag, lo, hi) => { const x = Number(v); if (v === undefined || v === '' || !Number.isFinite(x) || x < lo || x > hi) throw new Use(`${flag} ${v} is not a number from ${lo} to ${hi}`); return x };
function opts(list, allowed) {
  const o = { _: [] };
  for (let i = 0; i < list.length; i++) {
    if (!list[i].startsWith('--')) { o._.push(list[i]); continue }
    const k = list[i].slice(2); if (!allowed.includes(k)) throw new Use(`--${k} is not a flag here: ${allowed.map(a => '--' + a).join(', ')}`);
    if (list[i + 1] === undefined || list[i + 1].startsWith('--')) throw new Use(`--${k} needs a value`); o[k] = list[++i];
  }
  return o;
}

// ---------- parsers: provider answer -> features or rows ----------
const pt = (lon, lat, props) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: props });
const iso = ms => new Date(ms).toISOString();
const wrap = lon => ((lon + 540) % 360) - 180;
export function parseQuakes(text) {
  const j = JSON.parse(text); if (!Array.isArray(j.features)) throw new Use('the USGS answer has no features list');
  return j.features.filter(f => f.geometry && f.properties && f.properties.mag != null).map(f => pt(f.geometry.coordinates[0], f.geometry.coordinates[1],
    { name: f.properties.place || '', value: f.properties.mag, magnitude: f.properties.mag, depth_km: f.geometry.coordinates[2], time: iso(f.properties.time), tsunami: f.properties.tsunami === 1, id: f.id, url: f.properties.url }));
}
export function parseEvents(text) {
  const j = JSON.parse(text); if (!Array.isArray(j.events)) throw new Use('the EONET answer has no events list');
  const out = [];
  for (const e of j.events) {
    const g = (e.geometry || []).filter(x => x.type === 'Point' && Array.isArray(x.coordinates)).sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    if (!g.length) continue;
    const last = g[g.length - 1], cat = (e.categories || [])[0]?.id || '', sizes = g.map(x => x.magnitudeValue).filter(v => v != null);
    const props = { name: e.title, category: cat, value: sizes.length ? Math.max(...sizes) : null, unit: last.magnitudeUnit || null, time: new Date(last.date).toISOString(), first: new Date(g[0].date).toISOString(), id: e.id, url: (e.sources || [])[0]?.url || null };
    out.push(pt(last.coordinates[0], last.coordinates[1], props));
    if (g.length > 1) out.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: g.map(x => x.coordinates) }, properties: { ...props, track: true } });
  }
  return out;
}
export function parseIss(text) {
  const j = JSON.parse(text);
  if (j.iss_position) return [pt(+j.iss_position.longitude, +j.iss_position.latitude, { name: 'ISS', value: null, time: iso(j.timestamp * 1000) })];
  if (!Number.isFinite(j.latitude)) throw new Use('the ISS answer has no position');
  return [pt(j.longitude, j.latitude, { name: 'ISS', value: Math.round(j.altitude * 10) / 10, altitude_km: j.altitude, speed_kmh: Math.round(j.velocity), time: iso(j.timestamp * 1000) })];
}
export function parseAurora(text) {
  const j = JSON.parse(text); if (!Array.isArray(j.coordinates)) throw new Use('the OVATION answer has no coordinates');
  const t = new Date(j['Forecast Time']).toISOString();
  return j.coordinates.filter(c => c[2] > 0).map(([lon, lat, p]) => pt(wrap(lon), lat, { name: 'aurora', value: p, chance_pct: p, time: t }));
}
export function parseFlights(text) {
  const j = JSON.parse(text); if (!Array.isArray(j.states)) throw new Use('the OpenSky answer has no states list');
  const t = iso((j.time || 0) * 1000);
  return j.states.filter(s => s[5] != null && s[6] != null && !s[8]).map(s => { const alt = Math.round(s[13] ?? s[7] ?? 0);
    return pt(s[5], s[6], { name: String(s[1] || '').trim() || s[0], value: alt, altitude_m: alt, speed_ms: s[9], heading: s[10], country: s[2], icao24: s[0], time: t }) });
}
export function parseFires(text) {
  const [head, ...rows] = text.trim().split(/\r?\n/), h = head.split(','), i = k => h.indexOf(k);
  if (i('latitude') < 0 || i('frp') < 0) throw new Use('the FIRMS file has no latitude or frp column');
  return rows.map(r => r.split(',')).filter(c => Number.isFinite(+c[i('latitude')])).map(c => { const tm = String(c[i('acq_time')]).padStart(4, '0');
    return pt(+c[i('longitude')], +c[i('latitude')], { name: 'fire', value: +c[i('frp')], frp_mw: +c[i('frp')], confidence: c[i('confidence')], time: `${c[i('acq_date')]}T${tm.slice(0, 2)}:${tm.slice(2)}:00.000Z` }) });
}
const csvRows = text => text.split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#')).map(l => l.split(',').map(c => c.trim()));
export function parseCo2(text) {
  const [h, ...rows] = csvRows(text), y = h.indexOf('year'), m = h.indexOf('month'), a = h.indexOf('average'), d = h.indexOf('deseasonalized');
  if (y < 0 || a < 0) throw new Use('the GML file has no year or average column');
  return { columns: ['date', 'co2_ppm', 'deseasonalized_ppm'], rows: rows.filter(r => +r[a] > 0).map(r => [`${r[y]}-${String(r[m]).padStart(2, '0')}`, +r[a], +r[d]]) };
}
export function parseGistemp(text) {
  const rows = csvRows(text), hi = rows.findIndex(r => r[0] === 'Year'); if (hi < 0) throw new Use('the GISTEMP file has no Year header');
  const out = [];
  for (const r of rows.slice(hi + 1)) for (let k = 1; k <= 12; k++) if (/^\d{4}$/.test(r[0]) && r[k] && !r[k].startsWith('*')) out.push([`${r[0]}-${String(k).padStart(2, '0')}`, +r[k]]);
  return { columns: ['date', 'anomaly_c_vs_1951_1980'], rows: out };
}
export function parseHadcrut(text) {
  const [h, ...rows] = csvRows(text); if (!/^year$/i.test(h[0])) throw new Use('the HadCRUT5 file has no Year header');
  return { columns: ['date', 'anomaly_c_vs_1850_1900', 'uncertainty_c'], rows: rows.filter(r => /^\d{4}$/.test(r[0])).map(r => [r[0], +r[1], +r[2]]) };
}
export function parseSeaIce(text) {
  const rows = csvRows(text).filter(r => /^\d{4}$/.test(r[0]) && Number.isFinite(+r[3]) && +r[3] > 0);
  if (!rows.length) throw new Use('the NSIDC file has no daily rows');
  return { columns: ['date', 'extent_million_km2'], rows: rows.map(r => [`${r[0]}-${r[1].padStart(2, '0')}-${r[2].padStart(2, '0')}`, +r[3]]) };
}
export const decimalYearToDate = y => { const yr = Math.floor(y), a = Date.UTC(yr, 0, 1), b = Date.UTC(yr + 1, 0, 1); return new Date(a + (y - yr) * (b - a)).toISOString().slice(0, 10) };
export function parseSeaLevel(text) {
  const [h, ...rows] = csvRows(text); if (h[0] !== 'year') throw new Use('the sea level file has no year header');
  return { columns: ['date', 'sea_level_mm', 'satellite'], rows: rows.map(r => { let k = r.length - 1; while (k > 0 && r[k] === '') k--; return k > 0 ? [decimalYearToDate(+r[0]), +r[k], h[k]] : null }).filter(Boolean) };
}
export function parseKp(text) {
  const j = JSON.parse(text); if (!Array.isArray(j)) throw new Use('the Kp answer is not a list');
  const rows = Array.isArray(j[0]) ? j.slice(1).map(r => [r[0], +r[1]]) : j.map(r => [r.time_tag, +(r.Kp ?? r.kp)]);
  return { columns: ['time', 'kp'], rows: rows.filter(r => Number.isFinite(r[1])).map(([t, k]) => [new Date(t.replace(' ', 'T') + (/Z$/.test(t) ? '' : 'Z')).toISOString(), k]) };
}
const PARSE = { quakes: parseQuakes, events: parseEvents, iss: parseIss, aurora: parseAurora, flights: parseFlights, fires: parseFires, co2: parseCo2, 'temp-gistemp': parseGistemp, 'temp-hadcrut': parseHadcrut, 'seaice-north': parseSeaIce, 'seaice-south': parseSeaIce, sealevel: parseSeaLevel, kp: parseKp };

// ---------- request URLs ----------
export function requestUrl(feed, { from, to, bbox, min, limit, category } = {}) {
  const F = FEEDS[feed];
  if (feed === 'quakes') {
    const q = new URLSearchParams({ format: 'geojson', starttime: from, endtime: `${to}T23:59:59`, orderby: 'time', limit: String(Math.min(20000, limit)) });
    if (min !== undefined) q.set('minmagnitude', String(min));
    if (bbox) { const [w, s, e, n] = bbox; q.set('minlatitude', s); q.set('maxlatitude', n); q.set('minlongitude', w); q.set('maxlongitude', w <= e ? e : e + 360) }
    return `${F.url}?${q}`;
  }
  if (feed === 'events') {
    const q = new URLSearchParams(from ? { status: 'all', start: from, end: to } : { status: 'open' });
    if (category) q.set('category', category);
    if (bbox && bbox[0] < bbox[2]) q.set('bbox', [bbox[0], bbox[3], bbox[2], bbox[1]].join(',')); // EONET: min lon, max lat, max lon, min lat
    return `${F.url}?${q}`;
  }
  if (feed === 'flights' && bbox && bbox[0] < bbox[2]) return `${F.url}?${new URLSearchParams({ lamin: bbox[1], lomin: bbox[0], lamax: bbox[3], lomax: bbox[2] })}`;
  return F.url;
}
export function gibsUrl(layer, date, bbox, [w, h], png = true) {
  const q = new URLSearchParams({ SERVICE: 'WMS', VERSION: '1.1.1', REQUEST: 'GetMap', LAYERS: layer, STYLES: '', SRS: 'EPSG:4326', BBOX: bbox.join(','), WIDTH: String(w), HEIGHT: String(h), FORMAT: png ? 'image/png' : 'image/jpeg', TIME: date });
  return `${FEEDS.gibs.url}?${q}`;
}

// ---------- the source note and the commercial warning ----------
export function warning(feed) {
  const F = FEEDS[feed]; if (F.commercial === 'yes') return null;
  return F.commercial === 'no'
    ? `Commercial use: NO for ${feed} (${F.provider}: ${F.licence}). Fine for a test or a non-commercial piece, not for a monetised video. Instead: ${F.alt}.`
    : `Commercial use: UNCLEAR for ${feed} (${F.provider} names no licence that allows it). Before a monetised video, ask the provider or ${F.alt.startsWith('no ') ? 'leave it out: ' + F.alt : F.alt}.`;
}
export function sourceText(feed, url, fetchedAt, extra = '') {
  const F = FEEDS[feed];
  return [`feed: ${feed} (${F.what})`, `provider: ${F.provider}`, `url: ${url}`, `fetched: ${fetchedAt}`, `licence: ${F.licence}`, `commercial use: ${F.commercial}`, `terms read on: ${F.terms}`,
    `limits: ${F.limits}`, ...(F.alt && F.commercial !== 'yes' ? [`open alternative: ${F.alt}`] : []), ...(extra ? [extra] : []), '', 'Put this line in the video description:', F.credit, ''].join('\n');
}

// ---------- getting the bytes: the network, or a fixture folder ----------
async function getBytes(feed, url, { fallback } = {}) {
  const fx = process.env.ODYSSEUS_EARTH_FIXTURE;
  if (fx) { const f = path.join(fx, FEEDS[feed].file); if (!fs.existsSync(f)) throw new Use(`no fixture ${f} for ${feed}`, 2); return { buf: fs.readFileSync(f), type: '', url } }
  for (const u of [url, fallback].filter(Boolean)) {
    try {
      const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(120000) });
      if (r.status === 429) throw new Use(`${FEEDS[feed].provider} said 429 (too many requests): wait and try later (${FEEDS[feed].limits})`, 2);
      if (!r.ok) { if (u !== fallback && fallback) continue; throw new Use(`${FEEDS[feed].provider} said ${r.status} for ${u}: try again later`, 2) }
      return { buf: Buffer.from(await r.arrayBuffer()), type: r.headers.get('content-type') || '', url: u };
    } catch (e) { if (e instanceof Use) throw e; if (u === fallback || !fallback) throw new Use(`${FEEDS[feed].provider} did not answer (${e.cause?.code || e.name}): check the connection, or set ODYSSEUS_EARTH_FIXTURE to a folder of saved answers`, 2) }
  }
}

// ---------- fetch ----------
const writeSource = (out, feed, url, extra) => { const f = out + '.source.txt'; fs.writeFileSync(f, sourceText(feed, url, new Date().toISOString(), extra)); return f };
const say = (feed, lines) => { const w = warning(feed); console.log([...lines, `For the description: ${FEEDS[feed].credit}`, ...(w ? [w] : [])].join('\n')) };

async function fetchCmd(args) {
  const feed = args[0];
  if (!feed) throw new Use('name a feed: node scripts/earthdata.mjs feeds lists them');
  if (!FEEDS[feed]) throw new Use(`${feed} is not a feed here: ${Object.keys(FEEDS).join(', ')}${NOT_HERE.some(n => n[0] === feed) ? ` (${feed} is not in this tool: see feeds)` : ''}`);
  const F = FEEDS[feed];
  if (F.kind === 'image') return gibsCmd(args.slice(1));
  const o = opts(args.slice(1), ['out', 'from', 'to', 'bbox', 'min', 'limit', 'category']);
  if (!o.out) throw new Use(`give --out, like --out ${feed}${F.kind === 'series' ? '.csv' : '.geojson'}`);
  if (F.kind === 'series') {
    for (const k of ['bbox', 'min', 'limit', 'category']) if (o[k] !== undefined) throw new Use(`--${k} is for map feeds; ${feed} is a time series (use --from and --to)`);
    const { from, to } = dateRange(o, { years: true, maxTo: '9999-12-31' });
    const { buf, url } = await getBytes(feed, F.url), s = PARSE[feed](buf.toString('utf8'));
    const rows = s.rows.filter(r => { const k = r[0].slice(0, 10); return (!from || k >= from.slice(0, k.length)) && (!to || k <= to.slice(0, k.length)) });
    if (!rows.length) throw new Use(`no ${feed} values between ${from || 'the start'} and ${to || 'now'}: the series runs ${s.rows[0]?.[0]} to ${s.rows.at(-1)?.[0]}`, 2);
    fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true });
    if (/\.json$/i.test(o.out)) fs.writeFileSync(o.out, JSON.stringify({ feed, units: F.units, columns: s.columns, rows, credit: F.credit, commercial: F.commercial }, null, 1));
    else fs.writeFileSync(o.out, [s.columns.join(','), ...rows.map(r => r.join(','))].join('\n') + '\n');
    const src = writeSource(o.out, feed, url);
    return say(feed, [`wrote ${path.resolve(o.out)}: ${rows.length} ${feed} values (${F.units}), ${rows[0][0]} to ${rows.at(-1)[0]}; last ${rows.at(-1)[1]}`, `wrote ${path.resolve(src)}`]);
  }
  // point feeds
  if (o.category !== undefined && feed !== 'events') throw new Use('--category is for the events feed only');
  if (o.category !== undefined && !/^[a-zA-Z]+$/.test(o.category)) throw new Use('--category is one EONET category id, like wildfires, volcanoes or severeStorms');
  if (F.now && (o.from !== undefined || o.to !== undefined)) throw new Use(`${feed} gives only what is happening now (${F.what}): it has no past dates, so drop --from and --to`, 2);
  const bbox = o.bbox === undefined ? null : parseBbox(o.bbox), limit = o.limit === undefined ? 2000 : num(o.limit, '--limit', 1, 20000);
  const min = o.min === undefined ? (feed === 'aurora' ? 10 : undefined) : num(o.min, '--min', -10, 1e9);
  let { from, to } = dateRange(o);
  if (feed === 'quakes') { to = to || today(); from = from || new Date(Date.parse(to) - 7 * 864e5).toISOString().slice(0, 10) }
  if (feed === 'events' && (from || to)) { to = to || today(); from = from || new Date(Date.parse(to) - 30 * 864e5).toISOString().slice(0, 10) }
  const url = requestUrl(feed, { from, to, bbox, min, limit, category: o.category });
  const { buf, url: used } = await getBytes(feed, url, { fallback: F.fallback });
  let fs0 = PARSE[feed](buf.toString('utf8'));
  if (feed === 'events' && o.category) fs0 = fs0.filter(f => f.properties.category === o.category);
  const geoOf = f => f.geometry.type === 'Point' ? [f.geometry.coordinates] : f.geometry.coordinates;
  let feats = fs0.filter(f => (!bbox || geoOf(f).some(c => inBox(bbox, c[0], c[1]))) && (min === undefined || (f.properties.value ?? -Infinity) >= min));
  const pts = feats.filter(f => f.geometry.type === 'Point'); let cut = 0;
  if (pts.length > limit) { const keep = new Set([...pts].sort((a, b) => (b.properties.value ?? 0) - (a.properties.value ?? 0)).slice(0, limit)); cut = pts.length - limit; feats = feats.filter(f => f.geometry.type !== 'Point' || keep.has(f)) }
  const fell = F.fallback && used === F.fallback ? `answered by the fallback ${new URL(used).host}: credit "ISS position: Open Notify (open-notify.org)" too` : '';
  const gj = { type: 'FeatureCollection', earthdata: { feed, provider: F.provider, url: used, fetched: new Date().toISOString(), from, to, bbox, min: min ?? null, commercial: F.commercial, credit: F.credit + (fell ? '; ISS position: Open Notify (open-notify.org)' : '') }, features: feats };
  fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true }); fs.writeFileSync(o.out, JSON.stringify(gj));
  const src = writeSource(o.out, feed, used, [from ? `dates: ${from} to ${to}` : 'dates: now', fell].filter(Boolean).join('\n'));
  const lines = feats.filter(f => f.geometry.type === 'LineString').length, n = feats.length - lines;
  say(feed, [...(fell ? [fell] : []), `wrote ${path.resolve(o.out)}: ${n} point${n === 1 ? '' : 's'}${lines ? ` and ${lines} tracks` : ''}${from ? ` from ${from} to ${to}` : ' (now)'}${cut ? `; kept the ${limit} biggest, ${cut} more left out (raise --limit)` : ''}`, `wrote ${path.resolve(src)}`]);
}

export const blankImage = buf => { try { const p = decodePng(buf), c = p.channels, d = p.data; let lit = 0; for (let i = 0; i < d.length; i += c) { const a = c === 4 || c === 2 ? d[i + c - 1] : 255, v = c >= 3 ? d[i] + d[i + 1] + d[i + 2] : d[i]; if (a > 8 && v > 12) lit++ } return lit < d.length / c * 0.002 } catch { return false } };
async function gibsCmd(args) {
  const o = opts(args, ['out', 'date', 'bbox', 'size']), name = o._[0];
  if (!name) throw new Use(`name a layer: ${Object.keys(GIBS_LAYERS).join(', ')}, or any GIBS layer id`);
  if (!/^[A-Za-z0-9_-]+$/.test(name)) throw new Use(`${name} is not a layer name: ${Object.keys(GIBS_LAYERS).join(', ')}, or a GIBS layer id like MODIS_Aqua_CorrectedReflectance_TrueColor`);
  if (!o.out) throw new Use('give --out, like --out day.png');
  const [layer, , fixed] = GIBS_LAYERS[name] || [name];
  if (o.date === undefined && !fixed) throw new Use('give --date YYYY-MM-DD (GIBS daily pictures run about a day behind)');
  const date = fixed || parseDay(o.date, '--date');
  if (date > today()) throw new Use(`--date ${date} is in the future`);
  const bbox = o.bbox === undefined ? [-180, -90, 180, 90] : parseBbox(o.bbox);
  if (bbox[0] > bbox[2]) throw new Use('--bbox for gibs cannot cross the 180th meridian: fetch the two sides separately');
  const asp = (bbox[2] - bbox[0]) / (bbox[3] - bbox[1]), size = o.size ? parseSize(o.size) : asp >= 1 ? [1920, Math.round(1920 / asp)] : [Math.round(1920 * asp), 1920];
  if (size[0] > 4096 || size[1] > 4096) throw new Use(`--size ${size.join('x')}: GIBS pictures here are 4096 a side at most; fetch tiles of the box instead`);
  const png = !/\.jpe?g$/i.test(o.out), url = gibsUrl(layer, date, bbox, size, png), { buf, type } = await getBytes('gibs', url);
  const isImg = png ? buf.subarray(0, 4).equals(Buffer.from([137, 80, 78, 71])) : buf[0] === 0xff && buf[1] === 0xd8;
  if (!isImg) throw new Use(`GIBS sent no picture for ${layer} on ${date} (${type || 'not an image'}: ${buf.subarray(0, 160).toString('utf8').replace(/\s+/g, ' ')})`, 2);
  fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true }); fs.writeFileSync(o.out, buf);
  const src = writeSource(o.out, 'gibs', url, `layer: ${layer}, date ${date}, box ${bbox.join(',')} (west,south,east,north), ${size.join('x')} px, plain lon/lat (EPSG:4326)${fixed && o.date ? `; --date ignored: ${name} is fixed at ${fixed}` : ''}`);
  const blank = png && blankImage(buf);
  say('gibs', [`wrote ${path.resolve(o.out)}: ${layer} on ${date}, ${size.join('x')}, box ${bbox.join(',')}. Points on it: node scripts/earthdata.mjs points <file.geojson> --size ${size.join('x')} --bbox ${bbox.join(',')}`,
    ...(blank ? [`It is EMPTY: ${layer} has no picture on ${date} (that satellite may be off, or the day is not in yet). Try an earlier --date or another layer.`] : []), `wrote ${path.resolve(src)}`]);
  if (blank) process.exitCode = 2;
}

// ---------- points: lon/lat to frame pixels ----------
const RAD = Math.PI / 180;
export function equirect([W, H], [w, s, e, n] = [-180, -90, 180, 90]) {
  const span = e > w ? e - w : e + 360 - w;
  return (lon, lat) => { let dl = lon - w; if (dl < 0) dl += 360; if (lat < s || lat > n || dl > span) return null; return [dl / span * W, (n - lat) / (n - s) * H] };
}
export function ortho([W, H], lon0, lat0, R = 0.45 * Math.min(W, H)) {
  const p0 = lat0 * RAD, c0 = Math.cos(p0), s0 = Math.sin(p0);
  return (lon, lat) => { const p = lat * RAD, l = (lon - lon0) * RAD, cosc = s0 * Math.sin(p) + c0 * Math.cos(p) * Math.cos(l);
    if (cosc < 0) return null; return [W / 2 + R * Math.cos(p) * Math.sin(l), H / 2 - R * (c0 * Math.sin(p) - s0 * Math.cos(p) * Math.cos(l))] };
}
const r1 = v => Math.round(v * 10) / 10;
export function projectPoints(gj, proj) {
  const points = [], lines = []; let hidden = 0;
  for (const f of gj.features || []) {
    const p = f.properties || {};
    if (f.geometry?.type === 'Point') { const xy = proj(...f.geometry.coordinates); if (!xy) { hidden++; continue } points.push({ x: r1(xy[0]), y: r1(xy[1]), value: p.value ?? null, time: p.time ?? null, name: p.name ?? '' }) }
    else if (f.geometry?.type === 'LineString') { const xy = f.geometry.coordinates.map(c => proj(c[0], c[1])).filter(Boolean).map(([x, y]) => [r1(x), r1(y)]); if (xy.length > 1) lines.push({ name: p.name ?? '', points: xy }) }
  }
  return { points, lines, hidden };
}
// ---------- land: Natural Earth 1:110m (public domain), filled and outlined under the points ----------
const LAND_FILE = fileURLToPath(new URL('../data/land-110m.json', import.meta.url));
let landCache = null;
export function loadLand(file = LAND_FILE) {
  if (file === LAND_FILE && landCache) return landCache;
  if (!fs.existsSync(file)) throw new Use(`no land outlines at ${file}: the skill's data/land-110m.json is missing`);
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (j.type !== 'FeatureCollection' || !Array.isArray(j.features)) throw new Use(`${file} is not a GeoJSON FeatureCollection`);
  if (file === LAND_FILE) landCache = j; return j;
}
// even-odd point in polygon over every ring of every land polygon
export function onLand(land, lon, lat) {
  for (const f of land.features) {
    const g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const poly of polys) { let inside = false; for (const r of poly) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) inside = !inside } if (inside) return true }
  }
  return false;
}
// Land in frame pixels for a view: { kind: 'ortho', W, H, lon0, lat0, R } or { kind: 'equirect', W, H, bbox }.
// fills: one list of rings per polygon (fill even-odd); on a globe, hidden vertices sit on the rim and the rim is followed
// between them, so only the near hemisphere is filled; polygons wholly on the far side are left out.
// coasts: polylines of visible coast only (the cut edges along the 180th meridian and the South Pole are not coast).
// Self-contained on purpose: the page script carries a copy of it.
export function landRings(land, v) {
  const RAD = Math.PI / 180, fills = [], coasts = [], globe = v.kind === 'ortho', cx = v.W / 2, cy = v.H / 2, R = v.R;
  let P;
  if (globe) {
    const s0 = Math.sin(v.lat0 * RAD), c0 = Math.cos(v.lat0 * RAD);
    P = (lon, lat) => { const p = lat * RAD, l = (lon - v.lon0) * RAD, k = s0 * Math.sin(p) + c0 * Math.cos(p) * Math.cos(l); let x = R * Math.cos(p) * Math.sin(l), y = -R * (c0 * Math.sin(p) - s0 * Math.cos(p) * Math.cos(l));
      if (k < 0) { const d = Math.hypot(x, y) || 1; x = x / d * R; y = y / d * R } return [cx + x, cy + y, k >= 0] };
  } else {
    const b = v.bbox || [-180, -90, 180, 90], w = b[0], s = b[1], e = b[2], n = b[3], span = e > w ? e - w : e + 360 - w;
    P = (lon, lat) => { let dl = lon - w; if (e < w && dl < 0) dl += 360; return [dl / span * v.W, (n - lat) / (n - s) * v.H, true] };
  }
  const cut = (a, b) => (Math.abs(a[0]) >= 179.99 && Math.abs(b[0]) >= 179.99) || (a[1] <= -89.99 && b[1] <= -89.99);
  for (const f of land.features) {
    const g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const poly of polys) {
      const rings = []; let seen = false;
      for (const r of poly) {
        const q = r.map(c => P(c[0], c[1])), out = [];
        if (q.some(p => p[2])) seen = true;
        for (const p of q) {
          const a = out[out.length - 1];
          if (globe && a && !a[2] && !p[2]) { // both on the rim: follow the rim the short way
            const ta = Math.atan2(a[1] - cy, a[0] - cx); let d = Math.atan2(p[1] - cy, p[0] - cx) - ta; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
            for (let k = 1, n = Math.ceil(Math.abs(d) / 0.05); k < n; k++) out.push([cx + R * Math.cos(ta + d * k / n), cy + R * Math.sin(ta + d * k / n), false]);
          }
          out.push(p);
        }
        rings.push(out.map(p => [p[0], p[1]]));
        let line = [];
        for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i]; if (a[2] && b[2] && !cut(r[i - 1], r[i])) { if (!line.length) line.push([a[0], a[1]]); line.push([b[0], b[1]]) } else if (line.length) { coasts.push(line); line = [] } }
        if (line.length > 1) coasts.push(line);
      }
      if (seen) fills.push(rings);
    }
  }
  return { fills, coasts };
}
// A small RGB raster for the points check plot: sea, land, coast, graticule, rim and the dots, as a PNG
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export function plotPng(shot, land, look = 'night') {
  const [W, H] = shot.size, L = LOOKS[look], d = new Uint8Array(W * H * 3), globe = shot.projection === 'ortho';
  const put = (x, y, c, a = 1) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H) return; const o = (y * W + x) * 3; for (let k = 0; k < 3; k++) d[o + k] = Math.round(d[o + k] * (1 - a) + c[k] * a) };
  const fillRings = (rings, c) => { // even-odd scanline fill
    const edges = []; for (const r of rings) for (let i = 1; i < r.length; i++) if (r[i - 1][1] !== r[i][1]) edges.push([r[i - 1], r[i]]);
    for (let y = 0; y < H; y++) { const yc = y + 0.5, xs = []; for (const [a, b] of edges) if ((a[1] > yc) !== (b[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); xs.sort((p, q) => p - q); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)); x <= Math.min(W - 1, Math.floor(xs[i + 1] - 0.5)); x++) put(x, y, c) }
  };
  const line = (a, b, c, al = 1) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])) + 1; for (let i = 0; i <= n; i++) put(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, c, al) };
  const bg = hex(L.bg); for (let i = 0; i < W * H; i++) d.set(bg, i * 3);
  const view = globe ? { kind: 'ortho', W, H, lon0: shot.centre.lon, lat0: shot.centre.lat, R: shot.radius } : { kind: 'equirect', W, H, bbox: shot.bbox };
  if (globe) { const circ = []; for (let a = 0; a <= 360; a += 1) circ.push([W / 2 + shot.radius * Math.cos(a * RAD), H / 2 + shot.radius * Math.sin(a * RAD)]); fillRings([circ], hex(L.sea)) } else fillRings([[[0, 0], [W, 0], [W, H], [0, H], [0, 0]]], hex(L.sea));
  const lr = landRings(land, view); for (const rings of lr.fills) fillRings(rings, hex(L.land));
  const gp = globe ? ortho(shot.size, shot.centre.lon, shot.centre.lat, shot.radius) : equirect(shot.size, shot.bbox);
  for (let lo = -180; lo < 180; lo += 30) for (let la = -90; la < 90; la += 1) { const a = gp(lo, la), b = gp(lo, la + 1); if (a && b) line(a, b, hex(L.grid)) }
  for (let la = -60; la <= 60; la += 30) for (let lo = -180; lo < 180; lo += 1) { const a = gp(lo, la), b = gp(lo + 1, la); if (a && b) line(a, b, hex(L.grid)) }
  for (const c of lr.coasts) for (let i = 1; i < c.length; i++) line(c[i - 1], c[i], hex(L.coast));
  if (globe) for (let a = 0; a < 360; a += 0.1) put(W / 2 + shot.radius * Math.cos(a * RAD), H / 2 + shot.radius * Math.sin(a * RAD), hex(L.rim));
  const vals = shot.points.map(p => p.value).filter(Number.isFinite), lo = Math.min(...vals), hi = Math.max(...vals), u = Math.min(W, H) / 1080;
  for (const p of shot.points) { const k = hi > lo && Number.isFinite(p.value) ? (p.value - lo) / (hi - lo) : 0.5, r = (3 + 14 * Math.pow(k, 0.8)) * u; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) put(p.x + x, p.y + y, hex(L.dot), 0.85) }
  return encodePng(W, H, d, { channels: 3 });
}
function pointsCmd(args) {
  const o = opts(args, ['out', 'size', 'projection', 'lon', 'lat', 'bbox', 'radius', 'png', 'look']), file = o._[0];
  if (!file) throw new Use('name the GeoJSON: node scripts/earthdata.mjs points data.geojson --out shot.json');
  if (!fs.existsSync(file)) throw new Use(`no file ${path.resolve(file)}: fetch it first with node scripts/earthdata.mjs fetch <feed> --out ${file}`);
  if (!o.out) throw new Use('give --out, like --out shot.json');
  const size = parseSize(o.size || '1920x1080'), kind = o.projection || 'equirect';
  if (!['equirect', 'ortho'].includes(kind)) throw new Use(`--projection ${kind} is not one here: equirect or ortho`);
  if (kind === 'equirect' && (o.lon !== undefined || o.lat !== undefined || o.radius !== undefined)) throw new Use('--lon, --lat and --radius are for --projection ortho (a globe); equirect takes --bbox');
  if (kind === 'ortho' && o.bbox !== undefined) throw new Use('--bbox is for --projection equirect; a globe takes --lon and --lat');
  let gj; try { gj = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { throw new Use(`${file} is not GeoJSON`) }
  if (!Array.isArray(gj.features)) throw new Use(`${file} has no features list: it is not GeoJSON`);
  const bbox = o.bbox === undefined ? [-180, -90, 180, 90] : parseBbox(o.bbox);
  const lon = o.lon === undefined ? 0 : num(o.lon, '--lon', -180, 180), lat = o.lat === undefined ? 0 : num(o.lat, '--lat', -90, 90);
  const R = o.radius === undefined ? 0.45 * Math.min(...size) : num(o.radius, '--radius', 1, 20000);
  const r = projectPoints(gj, kind === 'ortho' ? ortho(size, lon, lat, R) : equirect(size, bbox));
  const shot = { size, projection: kind, ...(kind === 'ortho' ? { centre: { lon, lat }, radius: r1(R) } : { bbox }), source: gj.earthdata || null, hidden: r.hidden, points: r.points, lines: r.lines };
  fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true }); fs.writeFileSync(o.out, JSON.stringify(shot));
  let plot = '';
  if (o.png !== undefined) { if (!LOOKS[o.look || 'night']) throw new Use(`--look ${o.look} is not a look: ${Object.keys(LOOKS).join(', ')}`); fs.mkdirSync(path.dirname(path.resolve(o.png)), { recursive: true }); fs.writeFileSync(o.png, plotPng(shot, loadLand(), o.look || 'night')); plot = `\nwrote ${path.resolve(o.png)}: a check plot with Natural Earth land (public domain)` }
  else if (o.look !== undefined) throw new Use('--look goes with --png <file> (the check plot)');
  console.log(`wrote ${path.resolve(o.out)}: ${r.points.length} points${r.lines.length ? `, ${r.lines.length} tracks` : ''} in ${size.join('x')} (${kind}${kind === 'ortho' ? ` facing ${lon},${lat}, radius ${r1(R)} px` : ` ${bbox.join(',')}`}); ${r.hidden} ${kind === 'ortho' ? 'on the far side, hidden' : 'outside the box, left out'}.` + plot + (gj.earthdata ? `\nFor the description: ${gj.earthdata.credit}` : ''));
}

function feedsCmd() {
  const rows = Object.entries(FEEDS).map(([k, F]) => [k, F.provider, F.what, F.commercial, F.credit]);
  const w = [14, 22, 0, 10];
  console.log('feed           provider               commercial  what / credit line');
  for (const [k, p, what, c, cr] of rows) console.log(`${k.padEnd(w[0])} ${p.slice(0, 22).padEnd(w[1])} ${c.padEnd(w[3])}  ${what}\n${''.padEnd(49)}for the description: ${cr}`);
  console.log('\nnot in this tool:'); for (const [k, p, why] of NOT_HERE) console.log(`${k.padEnd(14)} ${p}: ${why}`);
  console.log('\ngibs layers: ' + Object.entries(GIBS_LAYERS).map(([k, v]) => `${k} (${v[1]})`).join('; '));
  console.log('Commercial "yes" means the provider\'s own page puts it in the public domain or under an open licence; "unclear" means no page said so. Each fetch writes <out>.source.txt with the terms page.');
}

// ---------- page: an interactive film page (film contract + live params) ----------
export const LOOKS = {
  ink: { bg: '#f4efe4', sea: '#e3e8e6', land: '#d6c9ab', coast: '#6f6450', grid: '#c9c2b2', rim: '#2b2b2b', dot: '#c8402a', ring: '#c8402a', line: '#1a1a1a', text: '#1a1a1a', soft: '#7a7264' },
  night: { bg: '#0b1020', sea: '#0f1830', land: '#25314f', coast: '#6a7aa3', grid: '#1d2844', rim: '#5c6c94', dot: '#ffb347', ring: '#ffd27a', line: '#f2c14e', text: '#e8e4d8', soft: '#8a93a6' },
  paper: { bg: '#efe2c8', sea: '#e8dcc0', land: '#cbb185', coast: '#7a6646', grid: '#d6c49c', rim: '#4a3b2a', dot: '#b5543a', ring: '#b5543a', line: '#4a3b2a', text: '#4a3b2a', soft: '#8b7a5c' },
};
// When the date string starts (a bare year or year-month is its first day), in ms
export const whenMs = s => { const v = String(s); return Date.parse(/^\d{4}$/.test(v) ? v + '-01-01T00:00:00Z' : /^\d{4}-\d{2}$/.test(v) ? v + '-01T00:00:00Z' : /^\d{4}-\d{2}-\d{2}$/.test(v) ? v + 'T00:00:00Z' : v) };
// reads <file>.source.txt: the feed name and the credit line under "Put this line in the video description:"
export function readSource(file) {
  const f = file + '.source.txt'; if (!fs.existsSync(f)) return { feed: null, credit: null };
  const L = fs.readFileSync(f, 'utf8').split(/\r?\n/), i = L.findIndex(l => /^Put this line in the video description/.test(l));
  return { feed: (/^feed: (\S+)/.exec(L[0]) || [])[1] || null, credit: i >= 0 ? L.slice(i + 1).filter(Boolean).join(' ') : null };
}
// a short on-screen title: the feed's description up to its first comma, colon or bracket
const titleOf = (F, feed, file) => { const s = (F.what || feed || path.basename(file)).split(/[,:(]/)[0].trim(); return s[0].toUpperCase() + s.slice(1) };
// the data a page embeds: points [lon, lat, value, ms, name] or a series [[ms, value]]
export function pageData(file, { projection = 'ortho', look = 'ink', size = [1920, 1080], seconds = 12 } = {}) {
  const src = readSource(file), text = fs.readFileSync(file, 'utf8'), base = { look, size, seconds, credit: src.credit || '' };
  if (/\.(geo)?json$/i.test(file) && /"FeatureCollection"/.test(text.slice(0, 400))) {
    const gj = JSON.parse(text), feed = gj.earthdata?.feed || src.feed, F = FEEDS[feed] || {};
    const points = gj.features.filter(f => f.geometry?.type === 'Point').map(f => [f.geometry.coordinates[0], f.geometry.coordinates[1], f.properties?.value ?? 1, Date.parse(f.properties?.time) || 0, String(f.properties?.name || '')]);
    if (!points.length) throw new Use(`${file} has no points to show`);
    const m = gj.earthdata?.min, title = titleOf(F, feed, file) + (feed === 'quakes' && m != null ? `, magnitude ${m} and up` : '');
    const land = loadLand();
    return { ...base, kind: 'points', projection, title, valueName: FEEDS[feed]?.min || 'value', credit: src.credit || gj.earthdata?.credit || '', points, land: { type: 'FeatureCollection', features: land.features.map(f => ({ type: 'Feature', geometry: f.geometry })) } };
  }
  let cols, rows;
  if (/\.json$/i.test(file)) { const j = JSON.parse(text); if (!Array.isArray(j.rows)) throw new Use(`${file} is neither GeoJSON nor a series from this tool`); cols = j.columns; rows = j.rows }
  else { const L = text.trim().split(/\r?\n/).map(l => l.split(',')); cols = L[0]; rows = L.slice(1) }
  const series = rows.map(r => [whenMs(r[0]), +r[1]]).filter(r => Number.isFinite(r[0]) && Number.isFinite(r[1])).sort((a, b) => a[0] - b[0]);
  if (series.length < 2) throw new Use(`${file} has fewer than two dated values: it needs a date column and a number column, like the CSV fetch writes`);
  const feed = src.feed, F = FEEDS[feed] || {};
  return { ...base, kind: 'series', title: titleOf(F, feed, file), units: F.units || cols[1], column: cols[1], series };
}
// The page script. It runs in the browser (and, for the self-check, in node's vm with a stand-in canvas). It reads only D.
function client(D) {
  const W = D.size[0], H = D.size[1], cv = document.getElementById('c'), c = cv.getContext('2d'), RAD = Math.PI / 180;
  const day = ms => new Date(ms).toISOString().slice(0, 10), dayMs = s => Date.parse(s + 'T00:00:00Z');
  const times = D.kind === 'points' ? D.points.map(p => p[3]) : D.series.map(p => p[0]);
  const t0 = Math.min(...times), t1 = Math.max(...times);
  const params = [];
  if (D.kind === 'points') {
    const vals = D.points.map(p => p[2]), vmin = Math.min(...vals), vmax = Math.max(...vals), step = vmax - vmin > 20 ? 1 : 0.1;
    const mid = D.points.reduce((a, p) => [a[0] + Math.cos(p[1] * RAD) * Math.cos(p[0] * RAD), a[1] + Math.cos(p[1] * RAD) * Math.sin(p[0] * RAD), a[2] + Math.sin(p[1] * RAD)], [0, 0, 0]);
    const lon0 = Math.round(Math.atan2(mid[1], mid[0]) / RAD), lat0 = Math.max(-60, Math.min(60, Math.round(Math.atan2(mid[2], Math.hypot(mid[0], mid[1])) / RAD)));
    params.push({ name: 'lon', label: 'Globe faces longitude', type: 'range', min: -180, max: 180, step: 1, value: lon0, live: true },
      { name: 'lat', label: 'Globe faces latitude', type: 'range', min: -90, max: 90, step: 1, value: lat0, live: true },
      { name: 'spin', label: 'Globe spin (degrees a second)', type: 'range', min: -30, max: 30, step: 1, value: 0, live: true },
      { name: 'min', label: 'Smallest ' + D.valueName + ' shown', type: 'range', min: vmin, max: vmax, step, value: vmin, live: true },
      { name: 'projection', label: 'Map or globe', type: 'select', options: ['ortho', 'equirect'], value: D.projection, live: true });
  }
  params.push({ name: 'from', label: 'From', type: 'date', min: day(t0), max: day(t1), value: day(t0), live: true },
    { name: 'to', label: 'To', type: 'date', min: day(t0), max: day(t1), value: day(t1), live: true },
    { name: 'look', label: 'Look', type: 'select', options: Object.keys(D.looks), value: D.look, live: true });
  const P = n => params.find(p => p.name === n).value;
  let last = 0;
  const stats = { shown: 0, hidden: 0, filtered: 0, drawnTo: null };
  const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3);
  function text(s, x, y, size, col, align) { // a halo in the background colour keeps titles readable over land
    c.font = size + 'px "Helvetica Neue", Arial, sans-serif'; c.textAlign = align || 'left'; c.lineJoin = 'round';
    c.strokeStyle = D.looks[P('look')].bg; c.lineWidth = size / 4; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y) }
  function drawPoints(t) {
    const L = D.looks[P('look')], globe = P('projection') === 'ortho', R = 0.45 * Math.min(W, H), cx = W / 2, cy = H / 2;
    const lon0 = P('lon') + P('spin') * t, lat0 = P('lat'), s0 = Math.sin(lat0 * RAD), c0 = Math.cos(lat0 * RAD);
    const proj = globe ? (lon, lat) => { const p = lat * RAD, l = (lon - lon0) * RAD, k = s0 * Math.sin(p) + c0 * Math.cos(p) * Math.cos(l); return k < 0 ? null : [cx + R * Math.cos(p) * Math.sin(l), cy - R * (c0 * Math.sin(p) - s0 * Math.cos(p) * Math.cos(l))] }
      : (lon, lat) => [((lon + 180) / 360) * W, ((90 - lat) / 180) * H];
    c.fillStyle = L.bg; c.fillRect(0, 0, W, H);
    if (globe) { c.fillStyle = L.sea; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill() } else { c.fillStyle = L.sea; c.fillRect(0, 0, W, H) }
    if (D.land) { // Natural Earth land: filled, then the coast on top (on a globe only the near side)
      const lr = landRings(D.land, globe ? { kind: 'ortho', W, H, lon0, lat0, R } : { kind: 'equirect', W, H });
      c.fillStyle = L.land;
      for (const rings of lr.fills) { c.beginPath(); for (const r of rings) r.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.fill('evenodd') }
      c.strokeStyle = L.coast; c.lineWidth = Math.max(1, Math.min(W, H) / 900); c.lineJoin = 'round';
      for (const ln of lr.coasts) { c.beginPath(); ln.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke() }
      stats.landFills = lr.fills.length; stats.coastLines = lr.coasts.length;
    }
    c.strokeStyle = L.grid; c.lineWidth = 1;
    const seg = pts => { let on = false; c.beginPath(); for (const q of pts) { if (!q) { on = false; continue } on ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); on = true } c.stroke() };
    for (let lo = -180; lo < 180; lo += 30) { const pts = []; for (let la = -90; la <= 90; la += 3) pts.push(proj(lo, la)); seg(pts) }
    for (let la = -60; la <= 60; la += 30) { const pts = []; for (let lo = -180; lo <= 180; lo += 3) pts.push(proj(lo, la)); seg(pts) }
    if (globe) { c.strokeStyle = L.rim; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke() }
    const a = dayMs(P('from')), b = dayMs(P('to')) + 864e5 - 1, span = Math.max(1, b - a), reveal = D.seconds * 0.8, vmin = params[3].min, vmax = params[3].max;
    const list = D.points.filter(p => p[3] >= a && p[3] <= b && p[2] >= P('min')).sort((x, y) => x[3] - y[3]);
    stats.filtered = D.points.length - list.length; stats.shown = 0; stats.hidden = 0;
    const cursor = a + span * Math.min(1, t / reveal);
    list.forEach((p, i) => {
      const at = t1 > t0 ? (p[3] - a) / span * reveal : i / list.length * reveal, age = t - at; if (age < 0) return;
      const xy = proj(p[0], p[1]); if (!xy) { stats.hidden++; return }
      stats.shown++;
      const k = vmax > vmin ? (p[2] - vmin) / (vmax - vmin) : 0.5, r = (3 + 17 * Math.pow(Math.max(0, k), 0.8)) * Math.min(W, H) / 1080, grow = ease(age / 0.35);
      if (age < 1.2) { c.strokeStyle = L.ring; c.globalAlpha = 1 - age / 1.2; c.lineWidth = 2; c.beginPath(); c.arc(xy[0], xy[1], r * (1 + age * 2.5), 0, 7); c.stroke(); c.globalAlpha = 1 }
      c.fillStyle = L.dot; c.globalAlpha = 0.85; c.beginPath(); c.arc(xy[0], xy[1], Math.max(0.5, r * grow), 0, 7); c.fill(); c.globalAlpha = 1;
    });
    const u = Math.min(W, H) / 1080;
    text(D.title, 48 * u, 70 * u, 34 * u, L.text); text(t1 > t0 ? day(Math.min(b, cursor)) : day(t1), 48 * u, 112 * u, 28 * u, L.soft);
    text(D.credit, 48 * u, H - 40 * u, 20 * u, L.soft);
  }
  function drawSeries(t) {
    const L = D.looks[P('look')], u = Math.min(W, H) / 1080, a = dayMs(P('from')), b = dayMs(P('to')) + 864e5 - 1;
    const S = D.series.filter(p => p[0] >= a && p[0] <= b); stats.shown = 0;
    c.fillStyle = L.bg; c.fillRect(0, 0, W, H);
    const x0 = 140 * u, x1 = W - 120 * u, y0 = H - 140 * u, y1 = 170 * u;
    text(D.title, 48 * u, 70 * u, 34 * u, L.text); text(D.credit, 48 * u, H - 40 * u, 20 * u, L.soft);
    if (S.length < 2) { text('No values between these dates', W / 2, H / 2, 32 * u, L.soft, 'center'); stats.drawnTo = null; return }
    const ta = S[0][0], tb = S[S.length - 1][0], vs = S.map(p => p[1]), lo0 = Math.min(...vs), hi0 = Math.max(...vs), pad = (hi0 - lo0) * 0.08 || 1, lo = lo0 - pad, hi = hi0 + pad;
    const X = v => x0 + (v - ta) / Math.max(1, tb - ta) * (x1 - x0), Y = v => y0 - (v - lo) / (hi - lo) * (y0 - y1);
    const stepOf = r => { const m = Math.pow(10, Math.floor(Math.log10(r / 5))); return [1, 2, 5, 10].map(k => k * m).find(k => r / k <= 6) };
    const vs1 = stepOf(hi - lo); c.strokeStyle = L.grid; c.lineWidth = 1;
    for (let v = Math.ceil(lo / vs1) * vs1; v <= hi; v += vs1) { c.beginPath(); c.moveTo(x0, Y(v)); c.lineTo(x1, Y(v)); c.stroke(); text(String(+v.toFixed(3)), x0 - 14 * u, Y(v) + 7 * u, 20 * u, L.soft, 'right') }
    const ya = new Date(ta).getUTCFullYear(), yb = new Date(tb).getUTCFullYear(), ys = yb - ya > 1 ? stepOf(yb - ya) : 0;
    if (ys) for (let y = Math.ceil(ya / ys) * ys; y <= yb; y += ys) { const x = X(Date.UTC(y, 0, 1)); if (x < x0) continue; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke(); text(String(y), x, y0 + 34 * u, 20 * u, L.soft, 'center') }
    else { text(day(ta), x0, y0 + 34 * u, 20 * u, L.soft, 'left'); text(day(tb), x1, y0 + 34 * u, 20 * u, L.soft, 'right') }
    text(D.units, x0, y1 - 24 * u, 22 * u, L.soft);
    const head = ta + (tb - ta) * Math.min(1, t / (D.seconds * 0.85));
    c.strokeStyle = L.line; c.lineWidth = 3 * u; c.lineJoin = 'round'; c.beginPath();
    let lastP = null;
    for (let i = 0; i < S.length; i++) { if (S[i][0] > head) break; const x = X(S[i][0]), y = Y(S[i][1]); i ? c.lineTo(x, y) : c.moveTo(x, y); lastP = S[i]; stats.shown++ }
    c.stroke(); stats.drawnTo = lastP ? lastP[0] : null;
    if (lastP) { c.fillStyle = L.dot; c.beginPath(); c.arc(X(lastP[0]), Y(lastP[1]), 6 * u, 0, 7); c.fill(); text(String(lastP[1]) + ' ' + D.units, X(lastP[0]) + 14 * u, Y(lastP[1]) - 12 * u, 24 * u, L.text, X(lastP[0]) > W - 300 * u ? 'right' : 'left'); text(day(lastP[0]), 48 * u, 112 * u, 28 * u, L.soft) }
  }
  function draw(t) { last = t; (D.kind === 'points' ? drawPoints : drawSeries)(t) }
  function set(o) {
    const applied = [], ignored = [];
    for (const k of Object.keys(o || {})) {
      const p = params.find(q => q.name === k), v = o[k]; if (!p) { ignored.push(k); continue }
      if (p.type === 'range') { const x = Number(v); if (!Number.isFinite(x)) { ignored.push(k); continue } p.value = Math.max(p.min, Math.min(p.max, x)) }
      else if (p.type === 'date') { const s = String(v); if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isFinite(dayMs(s))) { ignored.push(k); continue } p.value = s < p.min ? p.min : s > p.max ? p.max : s }
      else if (p.type === 'select') { if (!p.options.includes(v)) { ignored.push(k); continue } p.value = v }
      applied.push(k);
    }
    const f = params.find(q => q.name === 'from'), g = params.find(q => q.name === 'to'); if (f.value > g.value) { const s = f.value; f.value = g.value; g.value = s }
    window.film.lastSet = { applied, ignored }; draw(last); return window.film;
  }
  window.film = { seconds: D.seconds, ready: Promise.resolve(), draw, params, set, stats, lastSet: null };
  draw(0);
}
export function pageHtml(D) {
  const data = JSON.stringify({ ...D, looks: LOOKS }).replace(/</g, '\\u003c');
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(D.title)}</title><meta name="credit" content="${esc(D.credit)}">
<style>html,body{margin:0;background:#000}canvas{display:block;width:100vw;height:auto;max-height:100vh;object-fit:contain}</style></head>
<body><canvas id="c" width="${D.size[0]}" height="${D.size[1]}"></canvas>
<!-- made by scripts/earthdata.mjs page. Data: ${esc(D.credit)} -->
<script>
${landRings.toString()}
(${client.toString()})(${data});
</script></body></html>
`;
}
function pageCmd(args) {
  const o = opts(args, ['out', 'projection', 'look', 'size', 'seconds']), file = o._[0];
  if (!file) throw new Use('name the data: node scripts/earthdata.mjs page data.geojson --out <folder> (or a .csv from fetch)');
  if (!fs.existsSync(file)) throw new Use(`no file ${path.resolve(file)}: fetch it first with node scripts/earthdata.mjs fetch <feed> --out ${file}`);
  if (!o.out) throw new Use('give --out <folder>: the page goes in <folder>/film.html');
  const projection = o.projection || 'ortho'; if (!['ortho', 'equirect'].includes(projection)) throw new Use(`--projection ${projection} is not one here: ortho or equirect`);
  const look = o.look || 'ink'; if (!LOOKS[look]) throw new Use(`--look ${look} is not a look: ${Object.keys(LOOKS).join(', ')}`);
  const size = parseSize(o.size || '1920x1080'), seconds = o.seconds === undefined ? 12 : num(o.seconds, '--seconds', 2, 600);
  let D; try { D = pageData(file, { projection, look, size, seconds }) } catch (e) { if (e instanceof Use) throw e; throw new Use(`${file} could not be read as GeoJSON or a series CSV (${e.message.split('\n')[0]})`) }
  fs.mkdirSync(o.out, { recursive: true }); const f = path.join(o.out, 'film.html'); fs.writeFileSync(f, pageHtml(D));
  const n = D.kind === 'points' ? `${D.points.length} points revealed in time order on ${projection === 'ortho' ? 'a globe' : 'a flat map'}` : `a line of ${D.series.length} values drawn along time`;
  console.log(`wrote ${path.resolve(f)}: ${n}, ${seconds} s, look ${look}. Live params: window.film.params (${D.kind === 'points' ? 'lon, lat, spin, min, projection, ' : ''}from, to, look), changed with window.film.set({...}).\nStill: node scripts/render.mjs ${f} still.jpg --still ${Math.round(seconds * 0.9)}  Film: node scripts/render.mjs ${f} film.mp4` + (D.credit ? `\nOn the page and for the description: ${D.credit}` : '\nNo .source.txt next to the data: add the provider credit yourself.'));
}

// ---------- self-check (no network) ----------
const FX = {
  quakes: '{"type":"FeatureCollection","metadata":{"generated":1797012663000,"status":200,"count":3},"features":[{"type":"Feature","properties":{"mag":5,"place":"south of the Fiji Islands","time":1796117207046,"tsunami":0,"url":"https://earthquake.usgs.gov/earthquakes/eventpage/us6000uesn","type":"earthquake"},"geometry":{"type":"Point","coordinates":[179.0002,-23.5039,576.381]},"id":"us6000uesn"},{"type":"Feature","properties":{"mag":6.2,"place":"off the coast of Chile","time":1796200000000,"tsunami":1,"url":"u2","type":"earthquake"},"geometry":{"type":"Point","coordinates":[-72.5,-35.1,20]},"id":"us2"},{"type":"Feature","properties":{"mag":null,"place":"no magnitude","time":1796200000000,"tsunami":0,"url":"u3"},"geometry":{"type":"Point","coordinates":[10,10,5]},"id":"us3"}]}',
  events: '{"title":"EONET Events","events":[{"id":"EONET_27005","title":"Prescribed Fire SL RX","closed":null,"categories":[{"id":"wildfires","title":"Wildfires"}],"sources":[{"id":"IRWIN","url":"https://irwin.doi.gov/x"}],"geometry":[{"magnitudeValue":1088.00,"magnitudeUnit":"acres","date":"2026-12-08T12:38:00Z","type":"Point","coordinates":[-117.531232,48.808126]}]},{"id":"EONET_26968","title":"Tropical Cyclone Kaani","closed":null,"categories":[{"id":"severeStorms","title":"Severe Storms"}],"sources":[{"id":"JTWC","url":"https://www.metoc.navy.mil/x"}],"geometry":[{"magnitudeValue":45.00,"magnitudeUnit":"kts","date":"2026-12-08T18:00:00Z","type":"Point","coordinates":[79.6,3.3]},{"magnitudeValue":35.00,"magnitudeUnit":"kts","date":"2026-12-08T06:00:00Z","type":"Point","coordinates":[80.8,3.6]}]}]}',
  iss: '{"name":"iss","id":25544,"latitude":-45.2975,"longitude":18.3768,"altitude":418.2,"velocity":27580.1,"visibility":"daylight","timestamp":1797012716}',
  issOld: '{"iss_position": {"longitude": "18.3768", "latitude": "-45.2975"}, "message": "success", "timestamp": 1797012716}',
  aurora: '{"Observation Time": "2026-12-11T18:02:00Z", "Forecast Time": "2026-12-11T19:01:00Z", "Data Format": "[Longitude, Latitude, Aurora]", "coordinates": [[0, -90, 5], [0, -89, 0], [200, 67, 40], [359, 70, 12]]}',
  flights: '{"time":1797012700,"states":[["4b1805","SWR123  ","Switzerland",1797012690,1797012699,8.55,47.45,10972.8,false,230.1,85.2,0.0,null,11010.9,"1000",false,0],["abc123","","United States",1797012690,1797012699,-80.1,25.8,null,true,0,0,0,null,null,null,false,0],["def456","DAL9   ","United States",1797012690,1797012699,null,null,9000,false,200,10,0,null,9100,null,false,0]]}',
  fires: 'latitude,longitude,bright_ti4,scan,track,acq_date,acq_time,satellite,confidence,version,bright_ti5,frp,daynight\n-12.5,131.2,330.1,0.4,0.4,2026-12-10,0412,N20,n,2.0NRT,295.2,12.3,D\n34.1,-118.3,360.0,0.4,0.4,2026-12-10,2150,N20,h,2.0NRT,300.1,85.0,N\n',
  co2: '# --------------------------------------------------------------------\n# USE OF NOAA GML DATA\n#\n# These data are made freely available to the public and the scientific\n# community\nyear,month,decimal date,average,deseasonalized,ndays,sdev,unc\n1958,3,1958.2027,315.71,314.44,-1,-9.99,-0.99\n1958,4,1958.2877,317.45,315.16,-1,-9.99,-0.99\n1964,2,1964.1257,-99.99,-99.99,-1,-9.99,-0.99\n2026,10,2026.7917,424.87,427.51,27,0.30,0.11\n',
  gistemp: 'Land-Ocean: Global Means\nYear,Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec,J-D,D-N,DJF,MAM,JJA,SON\n1880,-.19,-.25,-.09,-.16,-.10,-.21,-.18,-.10,-.14,-.23,-.22,-.18,-.17,***,***,-.12,-.16,-.20\n2026,1.25,1.31,1.20,1.18,1.10,1.05,1.12,1.15,1.20,1.30,***,***,****,****,1.28,1.16,1.11,****\n',
  hadcrut: 'Year,HadCRUT5 (degC),HadCRUT5 uncertainty\n1850,-0.09,0.173\n1851,0.08,0.174\n2025,1.45,0.05\n',
  seaice: 'Year, Month, Day,     Extent,    Missing, Source Data\nYYYY,    MM,  DD, 10^6 sq km, 10^6 sq km, Source data product web sites: http://nsidc.org/data/nsidc-0081.html\n1978,    10,  26,     10.231,      0.000, [\'/ecs/x.bin\']\n1978,    10,  28,     10.420,      0.000, [\'/ecs/y.bin\']\n2026,    12,  09,     10.050,      0.000, [\'/ecs/z.bin\']\n',
  sealevel: "#title = mean sea level anomaly global ocean (Annual signals removed)\n#comment = Data use policy: ... 'Altimetry data are provided by NOAA Laboratory for Satellite Altimetry.'\nyear,TOPEX/Poseidon,Jason-1,Jason-2,Jason-3,Sentinel-6MF\n1992.96140,-19.33000,,,,\n2002.50000,-5.10000,-4.90000,,,\n2025.50000,,,,60.20000,61.00000\n",
  kp: '[{"time_tag":"2026-12-04T00:00:00","Kp":2.33,"a_running":9,"station_count":8},{"time_tag":"2026-12-04T03:00:00","Kp":3.33,"a_running":18,"station_count":8}]',
  kpOld: '[["time_tag","Kp","a_running","station_count"],["2026-12-04 00:00:00.000","2.33","9","8"]]',
};
function selfTest() {
  const ok = [], no = [], t = (name, f) => { let r = false; try { r = !!f() } catch { } (r ? ok : no).push(name) };
  const throws = (f, re) => { try { f() } catch (e) { return e instanceof Use && (!re || re.test(e.message)) && !/\n/.test(e.message) } return false };
  const near = (a, b, d = 0.06) => Math.abs(a - b) <= d;
  t('quakes: USGS GeoJSON parsed, the one with no magnitude dropped', () => { const q = parseQuakes(FX.quakes); return q.length === 2 && q[1].properties.magnitude === 6.2 && q[1].properties.tsunami && q[0].properties.depth_km === 576.381 && q[0].properties.time === '2026-12-01T09:26:47.046Z' && q[0].properties.name === 'south of the Fiji Islands' });
  t('events: EONET latest point, its size and a storm track in time order', () => { const e = parseEvents(FX.events), storm = e.find(f => f.properties.category === 'severeStorms' && !f.properties.track), track = e.find(f => f.properties.track);
    return e.length === 3 && storm.geometry.coordinates[0] === 79.6 && storm.properties.value === 45 && storm.properties.unit === 'kts' && track.geometry.coordinates[0][0] === 80.8 });
  t('iss: wheretheiss and open-notify answers both read', () => { const a = parseIss(FX.iss)[0], b = parseIss(FX.issOld)[0]; return a.geometry.coordinates[1] === -45.2975 && a.properties.altitude_km === 418.2 && b.geometry.coordinates[0] === 18.3768 && b.properties.time === '2026-12-11T18:11:56.000Z' });
  t('aurora: zero chances dropped, longitudes 0..359 turned into -180..180', () => { const a = parseAurora(FX.aurora); return a.length === 3 && a[1].geometry.coordinates[0] === -160 && a[2].geometry.coordinates[0] === -1 && a[1].properties.value === 40 });
  t('flights: on the ground and no-position aircraft dropped, callsign trimmed', () => { const f = parseFlights(FX.flights); return f.length === 1 && f[0].properties.name === 'SWR123' && f[0].properties.altitude_m === 11011 });
  t('fires: FIRMS CSV read with its time and power', () => { const f = parseFires(FX.fires); return f.length === 2 && f[1].properties.frp_mw === 85 && f[1].properties.time === '2026-12-10T21:50:00.000Z' });
  t('co2: comments skipped, -99.99 missing month dropped', () => { const s = parseCo2(FX.co2); return s.rows.length === 3 && s.rows[0][0] === '1958-03' && s.rows[0][1] === 315.71 && s.rows[2][1] === 424.87 });
  t('gistemp: monthly anomalies, *** gaps skipped', () => { const s = parseGistemp(FX.gistemp); return s.rows.length === 22 && s.rows[0][0] === '1880-01' && s.rows[0][1] === -0.19 && s.rows.at(-1)[0] === '2026-10' });
  t('hadcrut: yearly anomaly with uncertainty', () => { const s = parseHadcrut(FX.hadcrut); return s.rows.length === 3 && s.rows[2][1] === 1.45 && s.rows[2][2] === 0.05 && /1850_1900/.test(s.columns[1]) });
  t('sea ice: two header lines skipped, dates padded', () => { const s = parseSeaIce(FX.seaice); return s.rows.length === 3 && s.rows[0][0] === '1978-10-26' && s.rows[2][0] === '2026-12-09' && s.rows[2][1] === 10.05 });
  t('sea level: newest satellite wins, decimal year to a date', () => { const s = parseSeaLevel(FX.sealevel); return s.rows.length === 3 && s.rows[1][1] === -4.9 && s.rows[1][2] === 'Jason-1' && s.rows[2][2] === 'Sentinel-6MF' && s.rows[0][0] === '1992-12-17' && decimalYearToDate(2001) === '2001-01-01' });
  t('kp: both SWPC shapes (objects and the older list of lists)', () => parseKp(FX.kp).rows[1][1] === 3.33 && parseKp(FX.kpOld).rows[0][0] === '2026-12-04T00:00:00.000Z');
  t('bbox: parsed, checked, and a box across the 180th meridian works', () => { const b = parseBbox('170,-50,-170,-10'); return inBox(b, 179, -23) && inBox(b, -175, -20) && !inBox(b, 0, -20) && inBox(parseBbox('-30,30,45,72'), 10, 50) && throws(() => parseBbox('10,50,20,40'), /box/) && throws(() => parseBbox('a,b'), /box/) });
  t('dates: checked, in order, not in the future; series take a bare year', () => { const r = dateRange({ from: '2026-12-01', to: '2026-12-08' }, { maxTo: '2026-12-11' }), y = dateRange({ from: '1958', to: '1960' }, { years: true });
    return r.from === '2026-12-01' && y.from === '1958-01-01' && y.to === '1960-12-31' && throws(() => dateRange({ from: '2026-12-08', to: '2026-12-01' }), /after/) && throws(() => dateRange({ from: '2026-02-30' }), /not a date/) && throws(() => dateRange({ from: '2027-01-01' }, { maxTo: '2026-12-11' }), /future/) && throws(() => dateRange({ from: '1958' }), /not a date/) });
  t('quakes URL: dates, magnitude, box (across 180 as longitude past 180) and the 20000 cap', () => { const u = new URL(requestUrl('quakes', { from: '2026-12-01', to: '2026-12-08', min: 4.5, limit: 50000, bbox: [170, -50, -170, -10] })), q = u.searchParams;
    return q.get('starttime') === '2026-12-01' && q.get('endtime') === '2026-12-08T23:59:59' && q.get('minmagnitude') === '4.5' && q.get('limit') === '20000' && q.get('maxlongitude') === '190' });
  t('events URL: open now, or all events in a date range; EONET box order', () => { const a = new URL(requestUrl('events', {})).searchParams, b = new URL(requestUrl('events', { from: '2026-11-01', to: '2026-12-01', bbox: [-10, 30, 40, 60], category: 'wildfires' })).searchParams;
    return a.get('status') === 'open' && b.get('status') === 'all' && b.get('start') === '2026-11-01' && b.get('bbox') === '-10,60,40,30' && b.get('category') === 'wildfires' });
  t('gibs URL: WMS 1.1.1, lon/lat box, the day', () => { const q = new URL(gibsUrl('VIIRS_NOAA20_CorrectedReflectance_TrueColor', '2026-12-08', [-180, -90, 180, 90], [1920, 960])).searchParams; return q.get('BBOX') === '-180,-90,180,90' && q.get('SRS') === 'EPSG:4326' && q.get('TIME') === '2026-12-08' && q.get('WIDTH') === '1920' && q.get('FORMAT') === 'image/png' });
  t('source note: feed, url, time, licence, commercial flag and credit line', () => { const s = sourceText('quakes', 'https://x', '2026-12-11T00:00:00Z'); return /feed: quakes/.test(s) && /url: https:\/\/x/.test(s) && /fetched: 2026-12-11/.test(s) && /commercial use: yes/.test(s) && /Public Domain/.test(s) && s.trim().endsWith('Credit: U.S. Geological Survey') });
  t('source note: unclear and non-commercial feeds name the open alternative', () => /commercial use: unclear/.test(sourceText('temp-gistemp', 'u', 't')) && /temp-hadcrut/.test(sourceText('temp-gistemp', 'u', 't')) && /commercial use: no/.test(sourceText('flights', 'u', 't')));
  t('warnings: one line, NO for OpenSky, UNCLEAR for NASA, none for USGS or NOAA GML', () => { const f = warning('flights'), g = warning('temp-gistemp'); return /^Commercial use: NO for flights/.test(f) && !/\n/.test(f) && /UNCLEAR/.test(g) && /temp-hadcrut/.test(g) && warning('quakes') === null && warning('co2') === null });
  t('every feed has its terms filled in and a yes/no/unclear flag', () => Object.values(FEEDS).every(F => F.provider && F.url && F.licence && F.credit && F.terms && F.limits && ['yes', 'no', 'unclear'].includes(F.commercial) && (F.commercial === 'yes' || F.alt)));
  t('blank GIBS pictures are spotted', () => blankImage(encodePngTiny(8, 4, 0)) && !blankImage(encodePngTiny(8, 4, 200)));
  t('equirect: known lon/lat to pixel', () => { const p = equirect([1920, 1080]); return p(0, 0)[0] === 960 && p(0, 0)[1] === 540 && p(-180, 90)[0] === 0 && p(90, -45)[0] === 1440 && p(90, -45)[1] === 810 });
  t('equirect with a box: inside mapped, outside left out, across 180 too', () => { const p = equirect([1000, 500], [-30, 30, 45, 72]), q = equirect([400, 100], [170, -50, -170, -10]); return near(p(7.5, 51)[0], 500) && near(p(7.5, 51)[1], 250) && p(50, 50) === null && near(q(-170, -50)[0], 400) && near(q(180, -30)[0], 200) && q(0, -30) === null });
  t('ortho: the facing point is the centre, the far side is hidden', () => { const p = ortho([1000, 1000], 30, 20, 450); return near(p(30, 20)[0], 500) && near(p(30, 20)[1], 500) && p(210, -20) === null && p(30 + 180, 0) === null });
  t('ortho: known points (90 degrees east on the rim, 45 east, the north pole)', () => { const p = ortho([1000, 1000], 30, 0, 450), q = ortho([1000, 1000], 30, 20, 450); return near(p(120, 0)[0], 950) && near(p(75, 0)[0], 500 + 450 * Math.SQRT1_2) && near(q(0, 90)[0], 500) && near(q(0, 90)[1], 500 - 450 * Math.cos(20 * RAD)) });
  t('points: far-side points counted as hidden, tracks kept as lines', () => { const r = projectPoints({ features: [...parseEvents(FX.events), ...parseQuakes(FX.quakes)] }, ortho([1000, 1000], 80, 0)); return r.hidden === 3 && r.points.length === 1 && r.lines.length === 1 && r.points[0].name === 'Tropical Cyclone Kaani' });
  const land = loadLand();
  t('land: the Natural Earth file loads as Polygons and MultiPolygons, public domain named', () => land.type === 'FeatureCollection' && land.features.length > 100 && land.features.every(f => ['Polygon', 'MultiPolygon'].includes(f.geometry.type)) && /Natural Earth/.test(land.source) && /public domain/i.test(land.source) && fs.statSync(LAND_FILE).size < 150000);
  t('land: Colombo, Paris, Cairo, Lima are on land; mid-Atlantic, mid-Pacific, Indian Ocean are not', () => onLand(land, 79.86, 6.93) && onLand(land, 2.35, 48.86) && onLand(land, 31.24, 30.04) && onLand(land, -77.04, -12.05) && !onLand(land, -30, 0) && !onLand(land, -150, 0) && !onLand(land, 75, -20));
  t('land on a globe: only the near side is filled or outlined', () => {
    const v = { kind: 'ortho', W: 1000, H: 1000, lon0: 80, lat0: 7, R: 450 }, r = landRings(land, v), cx = 500, cy = 500;
    const inDisc = q => Math.hypot(q[0] - cx, q[1] - cy) <= 450.01, all = [...r.fills.flat(2), ...r.coasts.flat()];
    // facing Colombo: Sri Lanka's coast is at the centre; land wholly on the far side (the Americas among it) adds nothing
    const k = ([lo, la]) => Math.sin(7 * RAD) * Math.sin(la * RAD) + Math.cos(7 * RAD) * Math.cos(la * RAD) * Math.cos((lo - 80) * RAD);
    const farOnly = land.features.filter(f => f.geometry.coordinates.flat(f.geometry.type === 'Polygon' ? 1 : 2).every(p => k(p) < 0)), back = landRings({ features: farOnly }, v);
    const americas = farOnly.some(f => f.geometry.coordinates.flat(3).includes(-77.04) || JSON.stringify(f.geometry.coordinates).includes('[-58.'));
    return all.every(inDisc) && r.fills.length > 10 && farOnly.length > 10 && americas && back.fills.length === 0 && back.coasts.length === 0 && r.coasts.some(l => l.some(q => Math.hypot(q[0] - cx, q[1] - cy) < 10));
  });
  t('land on a map: every ring in the frame, the 180th-meridian cut is not drawn as coast', () => { const r = landRings(land, { kind: 'equirect', W: 1800, H: 900 }); return r.fills.flat(2).every(q => q[0] >= -0.01 && q[0] <= 1800.01 && q[1] >= -0.01 && q[1] <= 900.01) && !r.coasts.some(l => l.some((q, i) => i && Math.abs(q[0] - 1800) < 0.01 && Math.abs(l[i - 1][0] - 1800) < 0.01 && Math.abs(q[1] - l[i - 1][1]) > 5)) });
  t('check plot: a PNG with land and sea colours where they belong', () => {
    const shot = { size: [360, 180], projection: 'equirect', bbox: [-180, -90, 180, 90], points: [] }, png = decodePng(plotPng(shot, land, 'ink'));
    const px = (lon, lat) => { const x = Math.floor(lon + 180), y = Math.floor(90 - lat), o = (y * png.width + x) * png.channels; return [png.data[o], png.data[o + 1], png.data[o + 2]].map(n => n.toString(16).padStart(2, '0')).join('') };
    return px(20, 10) === LOOKS.ink.land.slice(1) && px(-25, 5) === LOOKS.ink.sea.slice(1) && px(-145, -5) === LOOKS.ink.sea.slice(1);
  });
  t('flags: an unknown flag, a missing value and a bad number are refused',() => throws(() => opts(['--bogus', '1'], ['out']), /not a flag/) && throws(() => opts(['--out'], ['out']), /needs a value/) && throws(() => num('x', '--min', 0, 10), /not a number/));
  // the page: run its script in node's vm with a stand-in canvas, then drive it through the film contract
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'earthdata-')), gjf = path.join(tmp, 'q.geojson'), csvf = path.join(tmp, 'co2.csv');
  try {
    fs.writeFileSync(gjf, JSON.stringify({ type: 'FeatureCollection', earthdata: { feed: 'quakes', credit: 'Credit: U.S. Geological Survey' }, features: [...parseQuakes(FX.quakes), pt(30, 10, { name: '</script><b>', value: 4.6, time: '2026-12-03T00:00:00Z' })] }));
    fs.writeFileSync(gjf + '.source.txt', sourceText('quakes', 'u', 't'));
    const co = parseCo2(FX.co2); fs.writeFileSync(csvf, [co.columns.join(','), ...co.rows.map(r => r.join(','))].join('\n')); fs.writeFileSync(csvf + '.source.txt', sourceText('co2', 'u', 't'));
    const load = html => { const js = /<script>\n([\s\S]*)\n<\/script>/.exec(html)[1], ctx = { window: {}, document: { getElementById: () => ({ getContext: () => new Proxy({}, { get: (o, k) => k in o ? o[k] : () => {}, set: (o, k, v) => (o[k] = v, true) }) }) } }; vm.runInNewContext(js, ctx); return ctx.window.film };
    const Dq = pageData(gjf, { seconds: 10 }), hq = pageHtml(Dq), fq = load(hq), Ds = pageData(csvf, { look: 'night' }), fs1 = load(pageHtml(Ds));
    t('page: data and the credit line embedded, no early </script>', () => hq.includes('Credit: U.S. Geological Survey') && (hq.match(/<\/script>/g) || []).length === 1 && Dq.points.length === 3 && Ds.series.length === 3);
    t('page: film contract (seconds, ready, draw at any time)', () => fq.seconds === 10 && typeof fq.ready.then === 'function' && [0, 2.5, 5, 9.99, 10, 30].every(x => (fq.draw(x), true)) && fs1.seconds === 12);
    t('page: params carry name, label, type, value, live; globe, min and dates are live', () => { const n = fq.params.map(p => p.name); return ['lon', 'lat', 'spin', 'min', 'from', 'to', 'projection', 'look'].every(k => n.includes(k)) && fq.params.every(p => p.name && p.label && p.type && p.value !== undefined && p.live === true && (p.type !== 'range' || p.min <= p.value && p.value <= p.max) && (p.type !== 'select' || p.options.includes(p.value))) && fs1.params.map(p => p.name).join() === 'from,to,look' });
    t('page: points revealed in time order (none before their time, all at the end)', () => { fq.set({ lon: -72, lat: -35, projection: 'equirect' }); fq.draw(1.5); const early = fq.stats.shown; fq.draw(10); return early === 1 && fq.stats.shown === 3 });
    t('page: set clamps, ignores unknown keys, and redraws', () => { fq.set({ lon: 999, bogus: 1, projection: 'mercator' }); return fq.params.find(p => p.name === 'lon').value === 180 && fq.lastSet.ignored.join() === 'bogus,projection' && fq.lastSet.applied.join() === 'lon' });
    t('page: land embedded and drawn, fewer land shapes on a globe than on a map', () => { fq.set({ projection: 'equirect' }); fq.draw(10); const m = fq.stats.landFills; fq.set({ projection: 'ortho' }); fq.draw(10); return Dq.land.features.length > 100 && /function landRings/.test(hq) && m > 100 && fq.stats.landFills > 0 && fq.stats.landFills < m && fq.stats.coastLines > 0 });
    t('page: the far side of the globe is hidden',() => { fq.set({ projection: 'ortho', lon: 0, lat: 0, min: 0 }); fq.draw(10); return fq.stats.hidden === 1 && fq.stats.shown === 2 });
    t('page: min filter and date window', () => { fq.set({ projection: 'equirect', min: 5.5 }); fq.draw(10); const a = fq.stats.shown; fq.set({ min: 0, from: '2026-12-02', to: '2026-12-03' }); fq.draw(10); const b = fq.stats.shown, gone = fq.stats.filtered; fq.set({ from: '2026-12-01', to: '2026-12-03' }); return a === 1 && b === 2 && gone === 1 });
    t('page: a series line is drawn along time', () => { fs1.draw(0); const a = fs1.stats.shown; fs1.draw(6); const b = fs1.stats.shown; fs1.draw(12); return a === 1 && b >= 2 && fs1.stats.shown === 3 && fs1.stats.drawnTo === whenMs('2026-10') });
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
  if (no.length) { console.error(`earthdata self-check: ${no.length} failed: ${no.join('; ')}`); process.exit(1) }
  console.log(`earthdata self-check: ${ok.length} passed`);
}
const encodePngTiny = (w, h, v) => encodePng(w, h, Array(w * h * 4).fill(v).map((x, i) => i % 4 === 3 ? 255 : x), { channels: 4 });

const USE = 'node scripts/earthdata.mjs feeds | fetch <feed> --out <file> [--from YYYY-MM-DD --to YYYY-MM-DD] [--bbox w,s,e,n] [--min N] [--limit 2000] | fetch gibs <layer> --date YYYY-MM-DD [--bbox w,s,e,n] [--size WxH] --out x.png | points <file.geojson> --out shot.json [--size 1920x1080] [--projection equirect|ortho] [--bbox w,s,e,n] [--lon 30 --lat 20] [--radius px] [--png plot.png --look night] | page <data.geojson|csv> --out <folder> [--projection ortho|equirect] [--look ink|night|paper] [--size WxH] [--seconds 12] | test';
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const [cmd, ...rest] = process.argv.slice(2);
  try {
    if (cmd === 'feeds') feedsCmd(); else if (cmd === 'fetch') await fetchCmd(rest); else if (cmd === 'points') pointsCmd(rest); else if (cmd === 'page') pageCmd(rest); else if (cmd === 'test') selfTest();
    else throw new Use(USE);
  } catch (e) { if (e instanceof Use) { console.error(e.message.trim().replace(/\.$/, '')); process.exit(e.code) } throw e }
}
