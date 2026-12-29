// The engine, worked out the way a real one works: air in, fuel to match, heat into push.
// Nothing here is a lookup of horsepower. Every number comes out of the parts the player bolted on.
// No graphics in this file, so the dyno and the tests can run it on its own.

export const R_AIR = 287.058, R_VAP = 461.495, GAMMA = 1.4, CP_AIR = 1005;
export const LHV = { petrol: 43.4e6, ethanol: 26.8e6 };       // joules in a kilogram of fuel
export const AFR = { petrol: 14.7, ethanol: 9.0 };            // air a kilogram of fuel wants
export const HVAP = { petrol: 350e3, ethanol: 900e3 };        // heat each takes to turn to vapour: why E85 runs cold

/** Saturation pressure of water vapour (Pa) at T kelvin — Tetens, good to a fraction of a percent on a street day. */
export const pSat = T => 610.78 * Math.exp(17.27 * (T - 273.15) / (T - 35.86));

/** Air density (kg/m^3) for a pressure, a temperature and a humidity. Damp air is lighter than dry air. */
export function density(p = 101325, T = 288.15, rh = 0) {
  const pv = Math.max(0, Math.min(1, rh)) * pSat(T), pd = p - pv;
  return pd / (R_AIR * T) + pv / (R_VAP * T);
}

/** The pressure the air is at, for a height above the sea. */
export const atmo = (alt = 0) => 101325 * Math.pow(1 - 2.25577e-5 * alt, 5.25588);

/** Swept volume in litres from the bore and stroke in millimetres. */
export const litres = (bore, stroke, cyl) => Math.PI * (bore / 2) ** 2 * stroke * cyl / 1e6;

/** Mean piston speed (m/s). Past about 20 the valve train and the rings are living on borrowed time. */
export const pistonSpeed = (stroke, rpm) => 2 * (stroke / 1000) * rpm / 60;

/** How well the cylinder fills at this speed: a hill that peaks where the cam and the pipes agree. */
export function ve(E, rpm) {
  const peak = E.vePeak || 6000, w = E.veWidth || 3400;
  const x = (rpm - peak) / w;
  let v = (E.veTop || .92) * Math.exp(-x * x * 1.35);        // the cam's own curve
  // the inlet tract rings at one speed: a small bonus there, a small dip either side
  if (E.runner) { const r = (rpm - E.runner) / 1100; v *= 1 + .05 * Math.exp(-r * r) - .012; }
  // the head can only pass so much air, whatever the cam asks for
  const cap = E.flow ? E.flow * 17 / (E.disp * 1000 / E.cyl * rpm / 1000) : 9;
  v = Math.min(v, cap);
  // valves float: the hill falls off a cliff past the spring's limit
  if (rpm > E.float) v *= Math.max(0, 1 - (rpm - E.float) / 900);
  return Math.max(0, v * (E.veScale || 1));
}

/**
 * What the turbo or the blower is doing at this speed and load.
 * A turbo lives on exhaust energy, so it comes in with revs and airflow; a blower is geared to the crank.
 * Returns the pressure ratio across the compressor and the work a blower steals from the crank.
 */
export function charge(E, rpm, throttle) {
  if (E.induct === 'none' || !E.boost) return { pr: 1, drive: 0, spool: 0 };
  const want = 1 + E.boost / 101.325;                                   // wastegate target, boost in kPa
  if (E.induct === 'super') {
    const pr = 1 + (want - 1) * Math.min(1, rpm / 1800) * throttle;      // geared to the crank: there from idle
    return { pr, drive: 1, spool: 1 };
  }
  // a turbo: exhaust energy rises with air through the engine, and a bigger housing waits longer for it
  const flow = ve(E, rpm) * E.disp * rpm / 2 / 60;                       // litres a second of air
  const need = (E.turboSize || 1) * 26;                                  // what this housing wants before it lights
  const spool = Math.max(0, Math.min(1, (flow * throttle - need * .35) / need));
  const pr = 1 + (want - 1) * spool * spool * (.25 + .75 * throttle);
  return { pr, drive: 0, spool };
}

/** Air temperature after the compressor, then after the intercooler takes its share of the heat back out. */
export function chargeTemp(E, Tamb, pr) {
  if (pr <= 1.001) return Tamb;
  const eff = E.compEff || .72;
  const Tc = Tamb * (1 + (Math.pow(pr, (GAMMA - 1) / GAMMA) - 1) / eff);
  const e = E.ic ?? 0;                                                   // 0 none, .55 stock, .85 big front mount
  return Tc - e * (Tc - (Tamb + (E.icSoak || 4)));
}

/** Stoichiometric air for the blend in the tank, and the energy in a kilogram of it. */
export function fuelMix(eth = 0) {
  const e = Math.max(0, Math.min(1, eth));
  return { afr: AFR.petrol * (1 - e) + AFR.ethanol * e, lhv: LHV.petrol * (1 - e) + LHV.ethanol * e, hvap: HVAP.petrol * (1 - e) + HVAP.ethanol * e };
}

/** How much of the fuel's heat the engine can turn into push: squeeze harder, get more, but only so far. */
export const otto = cr => 1 - Math.pow(cr, -(GAMMA - 1));

/**
 * The timing the fuel will stand before it knocks, as a fraction of the timing the engine wants.
 * Octane buys margin; so does a cold charge and ethanol's heat of vaporisation. Squeeze and boost spend it.
 */
export function knockRoom(E, F, iat, pr) {
  const octane = (F.ron || 95) + 14 * (F.eth || 0);                      // ethanol is worth a lot of octane
  const load = (E.cr - 8.5) * 2.2 + (pr - 1) * 6.5 + (iat - 298) * .06 - (E.meth ? 7 : 0);
  const room = (octane - 88) * 1.1 - load;
  return Math.max(.52, Math.min(1, 1 + room * .055));                    // 1 = all the timing it wants
}

/** How close the mixture is to the one that makes the most power (a little richer than stoichiometric). */
export function mixtureGain(lambda) {
  const x = (lambda - .86) / .17;                                        // best power sits near lambda .86
  return Math.max(.6, 1 - x * x * .22);
}

/** Friction and the work of breathing, as a mean pressure the engine pays before anything reaches the flywheel. */
export function fmep(E, rpm) {
  const sp = pistonSpeed(E.stroke, rpm);
  return 0.35e5 + 0.9e3 * rpm / 100 + 1.1e3 * sp * sp / 10 + (E.fric || 0) * 1e4;
}

/**
 * One point on the dyno: everything the engine is doing at this speed, throttle and weather.
 * Torque is in newton metres at the flywheel; fuel is kilograms a second.
 */
export function point(E, rpm, throttle = 1, S = {}) {
  const F = S.fuel || { ron: 95, eth: 0 };
  const Tamb = S.T ?? 298, pAmb = S.p ?? 101325, rh = S.rh ?? .4;
  rpm = Math.max(600, rpm);
  const th = Math.max(0, Math.min(1, throttle));
  const c = charge(E, rpm, th);
  const iat = chargeTemp(E, Tamb + (S.heatSoak || 0), c.pr);
  const map = pAmb * c.pr * (.06 + .94 * th) * (1 - (E.intakeLoss || .02));
  const rho = density(map, iat, rh);
  const fill = ve(E, rpm);
  const mAir = fill * (E.disp / 1000) * (rpm / 120) * rho;               // kg/s, four stroke: one fill every two turns
  const mix = fuelMix(F.eth);
  let lambda = S.lambda ?? (c.pr > 1.05 ? .82 : .88);                    // boost wants it richer to stay cool
  let mFuel = mAir / (mix.afr * lambda);
  // injectors and pump can only pass so much. Ask for more and the mixture goes lean, which is where engines die.
  if (E.fuelMax && mFuel > E.fuelMax) { mFuel = E.fuelMax; lambda = mAir / (mFuel * mix.afr); }
  const lean = lambda > 1.02 ? (lambda - 1.02) * 7 : 0;                  // lean under load: heat and detonation
  // ethanol's evaporation pulls heat out of the charge, which is worth real air
  const cool = Math.min(42, mFuel * mix.hvap / (mAir * CP_AIR + 1e-9));
  const dens2 = 1 + cool / iat * .55;
  const spark = Math.max(.45, knockRoom(E, F, iat - cool, c.pr) - lean * .12);
  const burn = otto(E.cr) * (E.burn || .62) * mixtureGain(lambda) * spark;
  let P = mFuel * dens2 * mix.lhv * burn;                                // indicated watts
  if (S.nos && E.nos) { const n = E.nos * 745.7 * (S.nosOn ? 1 : 0); P += n * (rpm > 2600 ? 1 : 0); }
  const pump = fmep(E, rpm) * (E.disp / 1000) * (rpm / 120);             // friction and breathing, in watts
  const blower = c.drive ? (c.pr - 1) * 10500 * (E.disp / 1000) * (rpm / 6000) : 0;
  let net = P - pump - blower;
  if (rpm > E.limit) net *= Math.max(0, 1 - (rpm - E.limit) / 220);      // the limiter cuts in
  const heat = Math.max(0, P - net) + Math.max(0, P) * .62;              // what has to leave through the water and the pipes
  const w = rpm * Math.PI / 30;
  return {
    rpm, torque: Math.max(-90, net / w), power: net, hp: net / 745.7, kw: net / 1000,
    ve: fill, map, iat, boost: (c.pr - 1) * 101.325, spool: c.spool, lambda, spark,
    fuel: mFuel, lean,
    bsfc: net > 1 ? mFuel * 3.6e6 / (net / 1000) : 0,                   // grams of fuel per kilowatt hour
    heat,                                                               // watts that have to leave through the water and the pipes
    knock: (spark < .82 ? (.82 - spark) * 5 : 0) + lean * 2.2,          // how hard it is detonating right now
  };
}

/** The whole pull, the way a rolling road draws it. */
export function dyno(E, S = {}, from = 1200, step = 250) {
  const out = [];
  for (let r = from; r <= E.limit + 400; r += step) out.push(point(E, r, 1, S));
  let best = out[0], bt = out[0];
  for (const p of out) { if (p.hp > best.hp) best = p; if (p.torque > bt.torque) bt = p; }
  return { curve: out, peakHp: best.hp, peakHpRpm: best.rpm, peakNm: bt.torque, peakNmRpm: bt.rpm };
}

/** A plain engine to start from: a 2.0 litre four, no blower, pump petrol. */
export const BASE = {
  bore: 86, stroke: 86, cyl: 4, cr: 10.5, disp: 2.0, flow: 190, runner: 4200,
  vePeak: 5200, veWidth: 2600, veTop: .92, float: 6800, limit: 6800,
  induct: 'none', boost: 0, ic: 0, compEff: .72, burn: .62, fric: 0, intakeLoss: .03, nos: 0,
};

/** Fill in what the parts imply: displacement, where it breathes best, how far it will rev. */
export function finish(E) {
  const e = { ...BASE, ...E };
  e.disp = +litres(e.bore, e.stroke, e.cyl).toFixed(3);
  e.float = Math.min(e.float, Math.round(21 / (2 * e.stroke / 1000) * 60));   // springs give up near 21 m/s of piston
  e.limit = Math.min(e.limit, e.float + 300);
  return e;
}
