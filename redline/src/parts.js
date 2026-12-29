// The catalogue. Every part is a handful of real numbers — millimetres, cubic centimetres, kilograms,
// coefficients — and the simulation reads those numbers directly. Nothing in here says "+15 horsepower".
// Names, makers and models are invented for this game.

export const CATS = [
  { id: 'block', name: 'Engine', group: 'Engine', help: 'Bore, stroke and cylinder count decide the swept volume — and how hard it can rev.' },
  { id: 'stroke', name: 'Stroker kit', group: 'Engine', help: 'A longer throw means more litres, more torque and a lower safe piston speed.' },
  { id: 'piston', name: 'Pistons & rods', group: 'Engine', help: 'Compression ratio turns heat into push. Forged parts take boost; high compression hates it.' },
  { id: 'cam', name: 'Camshafts', group: 'Engine', help: 'When the valves open and for how long: moves the whole power band up or down the rev range.' },
  { id: 'head', name: 'Cylinder head', group: 'Engine', help: 'Port flow in cfm. The ceiling on how much air the engine can breathe at high rpm.' },
  { id: 'intake', name: 'Intake manifold', group: 'Engine', help: 'Runner length tunes a pressure wave: long runners fill low down, short runners up high.' },
  { id: 'throttle', name: 'Throttle body', group: 'Engine', help: 'Restriction before the valves. Small ones cost a few percent of every breath.' },
  { id: 'springs', name: 'Valve springs', group: 'Engine', help: 'What stops the valves floating. Raise these before you raise the limiter.' },
  { id: 'exhaust', name: 'Exhaust', group: 'Engine', help: 'Back pressure costs power and scavenging makes it. Also most of what people hear.' },
  { id: 'induct', name: 'Forced induction', group: 'Air', help: 'A turbo lives on exhaust energy and waits for revs. A blower is geared to the crank and steals power to make power.' },
  { id: 'boost', name: 'Boost setting', group: 'Air', help: 'Wastegate target in kPa. The fastest way to break an engine that is out of octane.' },
  { id: 'ic', name: 'Intercooler', group: 'Air', help: 'Takes the compressor heat back out. Cold charge is dense charge and buys knock margin.' },
  { id: 'filter', name: 'Intake & filter', group: 'Air', help: 'Where the engine draws its air, and how hot that air is when it gets there.' },
  { id: 'inject', name: 'Injectors & pump', group: 'Fuel', help: 'Fuel the engine can actually deliver. Run out and the mixture goes lean under full boost.' },
  { id: 'blend', name: 'Fuel in the tank', group: 'Fuel', help: 'Octane buys timing. Ethanol buys octane and charge cooling, and costs range.' },
  { id: 'tune', name: 'ECU tune', group: 'Fuel', help: 'Target mixture, timing and the rev limiter. The map ties every other part together.' },
  { id: 'nos', name: 'Nitrous', group: 'Fuel', help: 'Bottled oxygen and a lot of cooling, for as long as the bottle lasts.' },
  { id: 'rad', name: 'Cooling', group: 'Engine', help: 'Heat has to leave. When it cannot, the tune pulls timing and the power goes with it.' },
  { id: 'box', name: 'Gearbox', group: 'Drive', help: 'How long you are off the throttle between gears.' },
  { id: 'ratio', name: 'Gear set', group: 'Drive', help: 'Close ratios keep the engine in its band; long ratios chase top speed.' },
  { id: 'final', name: 'Final drive', group: 'Drive', help: 'One number that multiplies every gear. Shorter accelerates, longer runs on.' },
  { id: 'diff', name: 'Differential', group: 'Drive', help: 'How hard the driven wheels are held together when one starts to spin.' },
  { id: 'layout', name: 'Driveline', group: 'Drive', help: 'Which wheels do the work — and how much is lost on the way to them.' },
  { id: 'clutch', name: 'Clutch & flywheel', group: 'Drive', help: 'Light flywheels rev fast and stall easily. A strong clutch holds the torque you built.' },
  { id: 'tyre', name: 'Tyres', group: 'Chassis', help: 'All of it goes through four patches of rubber. Compound, width and heat decide everything.' },
  { id: 'wheel', name: 'Wheels', group: 'Chassis', help: 'Rim size changes the rolling radius, which quietly regears the whole car.' },
  { id: 'susp', name: 'Suspension', group: 'Chassis', help: 'Ride height is an aerodynamic setting as much as a handling one.' },
  { id: 'brake', name: 'Brakes', group: 'Chassis', help: 'Stopping is grip too, and big discs stay cool when you use them again.' },
  { id: 'weight', name: 'Weight', group: 'Chassis', help: 'The cheapest horsepower there is, measured the other way round.' },
  { id: 'kit', name: 'Body kit', group: 'Body', help: 'Changes the shape the air has to go around, and the width of the stance.' },
  { id: 'wing', name: 'Rear wing', group: 'Body', help: 'Rear downforce, bought with drag. Too much and the nose goes light.' },
  { id: 'split', name: 'Front splitter', group: 'Body', help: 'Front downforce, and the other half of the balance.' },
  { id: 'floor', name: 'Floor & diffuser', group: 'Body', help: 'The quiet downforce: it works the air already under the car, so it costs almost no drag.' },
  { id: 'paint', name: 'Paint', group: 'Look', help: 'No effect on a stopwatch. Every effect on a street.' },
  { id: 'livery', name: 'Livery', group: 'Look', help: 'Stripes, panels and numbers.' },
  { id: 'glow', name: 'Underglow & lights', group: 'Look', help: 'Night work.' },
];

const P = (id, name, price, kg, set, note = '') => ({ id, name, price, kg, set, note });

export const PARTS = {
  block: [
    P('i4', 'Kessel 2.0 inline four', 0, 0, { bore: 86, stroke: 86, cyl: 4, vePeak: 5200, veWidth: 2600, float: 7000, limit: 6800, fric: 0 }, 'The one everyone starts with.'),
    P('i4b', 'Kessel 2.3 big bore four', 3400, 14, { bore: 92, stroke: 86, cyl: 4, vePeak: 5400, veWidth: 2700, float: 7000, limit: 6900, fric: .1 }),
    P('i6', 'Ardent 3.0 inline six', 7800, 68, { bore: 84, stroke: 90, cyl: 6, vePeak: 5600, veWidth: 3000, float: 7200, limit: 7000, fric: .25 }, 'Smooth, long, and it loves boost.'),
    P('v6', 'Mesa 3.5 V6', 6400, 52, { bore: 94, stroke: 84, cyl: 6, vePeak: 5400, veWidth: 2900, float: 6900, limit: 6700, fric: .22 }),
    P('f6', 'Halcyon 3.0 flat six', 9900, 44, { bore: 97, stroke: 68, cyl: 6, vePeak: 6600, veWidth: 3100, float: 8200, limit: 8000, fric: .2 }, 'Short stroke, high revs, low in the car.'),
    P('v8', 'Cordell 5.0 V8', 9200, 96, { bore: 93, stroke: 92, cyl: 8, vePeak: 5400, veWidth: 3000, float: 6800, limit: 6600, fric: .4 }),
    P('v8b', 'Cordell 6.1 big block', 13500, 124, { bore: 103, stroke: 92, cyl: 8, vePeak: 5200, veWidth: 3000, float: 6600, limit: 6500, fric: .48 }, 'Torque you can lean on from idle.'),
    P('i4r', 'Kessel 2.0 race four', 18500, -8, { bore: 88, stroke: 82, cyl: 4, vePeak: 7200, veWidth: 2900, float: 9400, limit: 9200, fric: .05 }, 'Dry sump, titanium rods, a short life.'),
  ],
  stroke: [
    P('none', 'Standard crank', 0, 0, {}),
    P('s1', '+6 mm throw', 2600, 4, { strokeAdd: 6, floatMul: .95 }),
    P('s2', '+12 mm throw', 4900, 7, { strokeAdd: 12, floatMul: .9 }, 'More litres, fewer revs.'),
    P('s3', 'Destroked race crank', 6800, -5, { strokeAdd: -8, floatMul: 1.12 }, 'Fewer litres, more revs.'),
  ],
  piston: [
    P('cast', 'Cast pistons', 0, 0, { cr: 10.5, strength: .5 }),
    P('forgeL', 'Forged, low compression', 2200, -2, { cr: 8.8, strength: 1 }, 'Built to live under boost.'),
    P('forgeM', 'Forged, 9.8:1', 2600, -2, { cr: 9.8, strength: .9 }),
    P('forgeH', 'Forged, 11.5:1 high compression', 3100, -3, { cr: 11.5, strength: .75 }, 'Lovely on petrol, fragile on boost.'),
    P('forgeX', 'Forged, 13.0:1 race', 5200, -4, { cr: 13.0, strength: .7 }, 'Wants race fuel or ethanol.'),
  ],
  cam: [
    P('stock', 'Standard cams', 0, 0, { peak: 0, width: 0, idle: 1 }),
    P('street', 'Street cams, 264°', 1400, 0, { peak: 500, width: 100, idle: .9 }),
    P('sport', 'Sport cams, 272°', 2300, 0, { peak: 900, width: 0, idle: .75 }),
    P('race', 'Race cams, 288°', 3900, 0, { peak: 1500, width: -300, idle: .5 }, 'Nothing below three thousand, everything above five.'),
    P('turbo', 'Boost cams, wide LSA', 2600, 0, { peak: 300, width: 500, idle: .85 }, 'Shaped for pressure, not for a lumpy idle.'),
  ],
  head: [
    P('stock', 'Standard head', 0, 0, { flow: 190 }),
    P('port', 'Ported and polished', 1800, 0, { flow: 224 }),
    P('cnc', 'CNC race port', 4600, -3, { flow: 262 }),
    P('big', 'Big valve race head', 8200, -6, { flow: 300 }),
  ],
  intake: [
    P('stock', 'Standard manifold', 0, 0, { runner: 4200 }),
    P('long', 'Long runner plenum', 900, 2, { runner: 3400 }, 'Fills the midrange.'),
    P('short', 'Short runner race plenum', 1600, -2, { runner: 5600 }, 'Everything happens at the top.'),
    P('ind', 'Individual throttle bodies', 5400, -4, { runner: 5200, intakeLoss: .008, idle: .7 }),
  ],
  throttle: [
    P('stock', '62 mm throttle', 0, 0, { intakeLoss: .03 }),
    P('74', '74 mm throttle', 620, 0, { intakeLoss: .018 }),
    P('88', '88 mm race throttle', 1300, 0, { intakeLoss: .010 }),
  ],
  springs: [
    P('stock', 'Standard springs', 0, 0, { floatAdd: 0 }),
    P('dual', 'Dual valve springs', 980, 0, { floatAdd: 700 }),
    P('ti', 'Titanium retainers & race springs', 2400, -1, { floatAdd: 1400 }),
  ],
  exhaust: [
    P('stock', 'Standard system', 0, 0, { veScale: 1, fric: 0, note: 1, loud: .2 }),
    P('cat', 'Sports cat-back', 1100, -6, { veScale: 1.015, loud: .45 }),
    P('head', 'Equal-length headers & 3 inch', 2400, -14, { veScale: 1.045, loud: .7 }),
    P('race', 'Straight pipe, no cat', 1900, -22, { veScale: 1.06, loud: 1, legal: 0 }, 'Loud enough to get noticed.'),
    P('side', 'Side-exit race exhaust', 3200, -18, { veScale: 1.055, loud: .95 }),
  ],
  induct: [
    P('none', 'Naturally aspirated', 0, 0, { induct: 'none', boostMax: 0 }),
    P('t1', 'Vane turbo, small (1.0)', 4200, 22, { induct: 'turbo', turboSize: .8, compEff: .70, boostMax: 140 }, 'Lights up early, runs out of breath.'),
    P('t2', 'Ball bearing turbo, medium (1.5)', 6900, 26, { induct: 'turbo', turboSize: 1.5, compEff: .74, boostMax: 210 }),
    P('t3', 'Billet turbo, large (2.3)', 11500, 32, { induct: 'turbo', turboSize: 2.3, compEff: .78, boostMax: 300 }, 'Nothing, nothing, nothing — everything.'),
    P('tt', 'Twin small turbos', 13800, 38, { induct: 'turbo', turboSize: 1.1, compEff: .76, boostMax: 230 }),
    P('sc', 'Roots blower', 8800, 44, { induct: 'super', compEff: .62, boostMax: 110 }, 'Boost from idle, and it drinks crank power to make it.'),
    P('cf', 'Centrifugal supercharger', 9600, 28, { induct: 'super', compEff: .72, boostMax: 150 }),
  ],
  boost: [
    P('b0', 'Wastegate spring only', 0, 0, { boost: 55 }),
    P('b1', 'Manual boost controller', 180, 0, { boost: 85 }),
    P('b2', 'Electronic controller, 1.0 bar', 740, 1, { boost: 100 }),
    P('b3', 'Electronic controller, 1.4 bar', 740, 1, { boost: 140 }),
    P('b4', 'Race controller, 1.8 bar', 1400, 1, { boost: 180 }),
    P('b5', 'Race controller, 2.4 bar', 1400, 1, { boost: 240 }, 'Only with the fuel and the pistons to match.'),
  ],
  ic: [
    P('none', 'No intercooler', 0, 0, { ic: 0 }),
    P('top', 'Top mount, standard', 400, 6, { ic: .55, icSoak: 9 }),
    P('front', 'Front mount, bar and plate', 1500, 11, { ic: .82, icSoak: 4 }),
    P('race', 'Race core with water spray', 3200, 14, { ic: .91, icSoak: 2 }),
    P('chiller', 'Air-to-water chiller & ice tank', 5400, 26, { ic: .97, icSoak: 0 }, 'Good for one pass at a time.'),
  ],
  filter: [
    P('stock', 'Airbox, paper filter', 0, 0, { heatSoakAdd: 3 }),
    P('cone', 'Open cone filter', 240, -2, { heatSoakAdd: 8 }, 'Loud induction noise, hot engine bay air.'),
    P('cold', 'Cold air feed from the bumper', 620, 0, { heatSoakAdd: 0 }),
    P('ram', 'Roof scoop ram air', 1300, 3, { heatSoakAdd: -2, cdAdd: .012 }),
  ],
  inject: [
    P('stock', '280 cc injectors, standard pump', 0, 0, { cc: 280, duty: .85 }),
    P('i550', '550 cc injectors, uprated pump', 900, 2, { cc: 550, duty: .88 }),
    P('i1000', '1000 cc injectors, twin pumps', 2100, 4, { cc: 1000, duty: .9 }),
    P('i1600', '1600 cc injectors, surge tank', 3900, 7, { cc: 1600, duty: .9 }),
    P('idi', 'Direct injection, 2200 cc equivalent', 6400, 5, { cc: 2200, duty: .92 }),
  ],
  blend: [
    P('91', '91 octane pump', 0, 0, { ron: 91, eth: .1, cost: 1 }),
    P('95', '95 octane pump', 0, 0, { ron: 95, eth: .1, cost: 1.08 }),
    P('98', '98 octane super', 0, 0, { ron: 98, eth: .05, cost: 1.2 }),
    P('100', '100 octane race petrol', 0, 0, { ron: 100, eth: 0, cost: 2.4 }),
    P('e30', 'E30 blend', 0, 0, { ron: 95, eth: .3, cost: 1.15 }, 'Pump fuel with a third ethanol: cheap octane.'),
    P('e85', 'E85', 0, 0, { ron: 95, eth: .85, cost: 1.1 }, 'Huge octane and a cold charge, for a third more fuel burned.'),
    P('meth', '98 with methanol injection', 1200, 9, { ron: 98, eth: .05, meth: 1, cost: 1.4 }),
  ],
  tune: [
    P('stock', 'Factory map', 0, 0, { burn: .62, lambda: null, limitAdd: 0 }),
    P('street', 'Street remap', 800, 0, { burn: .645, lambda: null, limitAdd: 300 }),
    P('agg', 'Aggressive map', 1900, 0, { burn: .665, lambda: .80, limitAdd: 500 }, 'Rich and early. Leaves nothing on the table and no margin either.'),
    P('safe', 'Conservative boost map', 1500, 0, { burn: .635, lambda: .78, limitAdd: 200 }, 'Rich, cool, and it will still be here next month.'),
    P('race', 'Race calibration, flat shift', 4200, 0, { burn: .68, lambda: .82, limitAdd: 800, flatfoot: 1 }),
  ],
  nos: [
    P('none', 'No nitrous', 0, 0, { nos: 0, bottle: 0 }),
    P('wet50', 'Wet shot, 50 hp', 900, 14, { nos: 50, bottle: 14 }),
    P('wet100', 'Wet shot, 100 hp', 1400, 18, { nos: 100, bottle: 18 }),
    P('dry150', 'Direct port, 150 hp', 2800, 22, { nos: 150, bottle: 22 }, 'Only with the fuel to feed it.'),
    P('prog', 'Progressive controller, 200 hp', 4600, 26, { nos: 200, bottle: 26 }),
  ],
  rad: [
    P('stock', 'Standard radiator', 0, 0, { rad: 1 }),
    P('alloy', 'Alloy radiator & slim fans', 700, -4, { rad: 1.35 }),
    P('race', 'Race core, oil cooler, vented bonnet', 2200, 2, { rad: 1.8, cdAdd: -.004 }),
  ],
  box: [
    P('man5', 'Five speed manual', 0, 0, { box: 'manual', gearsN: 5 }),
    P('man6', 'Six speed manual', 2400, 6, { box: 'manual', gearsN: 6 }),
    P('dct', 'Twin clutch, seven speed', 9800, 34, { box: 'dct', gearsN: 7 }),
    P('seq', 'Sequential dog box, six speed', 12400, -12, { box: 'sequential', gearsN: 6 }, 'Brutal, fast, and it never pretends to be comfortable.'),
    P('auto', 'Strengthened automatic', 3600, 28, { box: 'auto', gearsN: 6 }),
  ],
  ratio: [
    P('stock', 'Standard ratios', 0, 0, { first: 3.54, last: .68 }),
    P('close', 'Close ratio set', 2600, 0, { first: 2.96, last: .86 }, 'Lives in the power band, hates traffic.'),
    P('drag', 'Drag set, long first', 2200, 0, { first: 2.55, last: .74 }),
    P('short', 'Short road set', 1800, 0, { first: 3.85, last: .62 }),
  ],
  final: [
    P('f33', '3.31 final', 600, 0, { final: 3.31 }),
    P('f39', '3.90 final', 0, 0, { final: 3.90 }),
    P('f44', '4.44 final', 650, 0, { final: 4.44 }),
    P('f50', '5.00 drag final', 850, 0, { final: 5.00 }),
  ],
  diff: [
    P('open', 'Open differential', 0, 0, { lsd: 0 }),
    P('lsd', 'Plate limited slip, 45%', 1400, 4, { lsd: .45 }),
    P('lsd2', 'Plate limited slip, 70%', 2100, 4, { lsd: .7 }),
    P('spool', 'Welded spool', 400, 0, { lsd: 1 }, 'Straight lines only.'),
  ],
  layout: [
    P('rwd', 'Rear wheel drive', 0, 0, { layout: 'rwd', loss: .13 }),
    P('fwd', 'Front wheel drive', 0, -30, { layout: 'fwd', loss: .11 }),
    P('awd', 'All wheel drive conversion', 14500, 78, { layout: 'awd', loss: .17, awdFront: .42 }),
  ],
  clutch: [
    P('stock', 'Standard clutch & flywheel', 0, 0, { inertia: .22, hold: 420 }),
    P('sport', 'Sprung sport clutch, light flywheel', 1200, -6, { inertia: .16, hold: 620 }),
    P('twin', 'Twin plate race clutch', 3400, -11, { inertia: .12, hold: 1100 }, 'Revs like a switch.'),
  ],
  tyre: [
    P('street', 'All-season street, 225', 0, 0, { compound: 'street', width: 225 }),
    P('sport', 'Summer sport, 245', 900, 0, { compound: 'sport', width: 245 }),
    P('sport2', 'Summer sport, 285 wide', 1500, 6, { compound: 'sport', width: 285 }),
    P('semi', 'Semi-slick, 265', 2200, 2, { compound: 'semi', width: 265 }),
    P('slick', 'Track slick, 305', 3800, 8, { compound: 'slick', width: 305 }),
    P('drag', 'Drag radial, 315', 2600, 10, { compound: 'drag', width: 315 }, 'Hooks like nothing else, and goes off in the rain.'),
    P('snow', 'Winter, 225', 700, 0, { compound: 'snow', width: 225 }),
  ],
  wheel: [
    P('17', '17 inch cast', 0, 0, { rim: 17, profile: 45, kg: 0 }),
    P('18', '18 inch flow formed', 1200, -6, { rim: 18, profile: 40 }),
    P('19', '19 inch forged', 2800, -14, { rim: 19, profile: 35 }),
    P('20', '20 inch forged deep dish', 3600, -8, { rim: 20, profile: 30 }),
    P('15d', '15 inch drag beadlock', 1800, -18, { rim: 15, profile: 60 }, 'Tall sidewall, short gearing, instant launch.'),
  ],
  susp: [
    P('stock', 'Standard springs', 0, 0, { ride: .14, cgHeight: .52, stiff: .4 }),
    P('low', 'Lowering springs', 700, -4, { ride: .115, cgHeight: .49, stiff: .55 }),
    P('coil', 'Adjustable coilovers', 2400, -8, { ride: .10, cgHeight: .47, stiff: .75 }),
    P('race', 'Race coilovers & solid bushes', 5200, -14, { ride: .085, cgHeight: .44, stiff: .95 }),
    P('air', 'Air suspension', 4400, 22, { ride: .095, cgHeight: .48, stiff: .5 }, 'Slammed at the lights, lifted over the kerb.'),
  ],
  brake: [
    P('stock', 'Standard brakes', 0, 0, { brake: 14000 }),
    P('pad', 'Performance pads & fluid', 450, 0, { brake: 16500 }),
    P('big', 'Four pot big brake kit', 3200, 6, { brake: 21000 }),
    P('carbon', 'Carbon ceramic', 9800, -14, { brake: 24000 }),
  ],
  weight: [
    P('full', 'Full interior', 0, 0, { kg: 0 }),
    P('strip', 'Rear seats out, no spare', 300, -42, { kg: -42 }),
    P('cage', 'Stripped shell & cage', 4200, -96, { kg: -96, stiff: .15 }),
    P('carbon', 'Carbon panels & lexan glass', 11800, -138, { kg: -138 }),
  ],
  kit: [
    P('stock', 'Standard body', 0, 0, { cdBase: .34, width: 1.84, fill: .82 }),
    P('street', 'Street kit, skirts and lip', 1600, 12, { cdBase: .325, width: 1.86, fill: .82 }),
    P('wide', 'Widebody arches', 4800, 26, { cdBase: .355, width: 1.98, widebody: 1, fill: .83 }),
    P('aero', 'Aero body, sealed grille, mirror cams', 7600, 4, { cdBase: .288, width: 1.85, smooth: 1, fill: .80 }),
    P('time', 'Time attack shell', 12500, -18, { cdBase: .34, width: 2.02, widebody: 1, smooth: .6, fill: .84 }),
  ],
  wing: [
    P('none', 'No wing', 0, 0, { wing: 0 }),
    P('duck', 'Ducktail lip', 600, 3, { wing: .12, ducktail: 1 }),
    P('street', 'Street wing', 1200, 7, { wing: .45 }),
    P('gt', 'GT swan neck wing', 3800, 11, { wing: 1.0 }),
    P('time', 'Time attack wing, high element', 6900, 15, { wing: 1.45 }, 'Glued to the road, and it will cost you ten miles an hour.'),
  ],
  split: [
    P('none', 'No splitter', 0, 0, { splitter: 0 }),
    P('lip', 'Front lip', 500, 3, { splitter: .3 }),
    P('split', 'Splitter with rods', 1900, 6, { splitter: .8 }),
    P('time', 'Race splitter & dive planes', 4200, 9, { splitter: 1.3 }),
  ],
  floor: [
    P('none', 'Standard floor', 0, 0, { diffuser: 0 }),
    P('flat', 'Flat floor panels', 1400, 8, { diffuser: .4, smoothAdd: .3 }),
    P('diff', 'Rear diffuser', 2600, 7, { diffuser: .9 }),
    P('race', 'Full underbody & race diffuser', 5600, 12, { diffuser: 1.35, smoothAdd: .5 }),
  ],
  paint: [
    P('midnight', 'Midnight blue', 0, 0, { col: 0x27406e }), P('ember', 'Ember orange', 150, 0, { col: 0xc2561c }),
    P('bone', 'Bone white', 150, 0, { col: 0xd9d6cc }), P('acid', 'Acid lime', 220, 0, { col: 0x9fd13a }),
    P('plum', 'Plum metallic', 220, 0, { col: 0x4a2250 }), P('gunmetal', 'Gunmetal', 180, 0, { col: 0x3a3f45 }),
    P('rust', 'Primer and rust', 90, 0, { col: 0x6b4a33, rough: .9 }), P('pearl', 'Shifting pearl', 1400, 0, { col: 0x2b6f7a, shift: 1 }),
    P('chrome', 'Liquid chrome wrap', 2200, 0, { col: 0xbfc6cc, metal: 1 }), P('matte', 'Matte black', 600, 0, { col: 0x15161a, rough: .85 }),
  ],
  livery: [
    P('none', 'Clean', 0, 0, { livery: 0 }), P('stripe', 'Twin centre stripes', 240, 0, { livery: 1 }),
    P('side', 'Side flash', 240, 0, { livery: 2 }), P('number', 'Door numbers', 160, 0, { livery: 3 }),
    P('full', 'Full sponsor wrap', 900, 0, { livery: 4 }), P('ghost', 'Ghost graphics', 700, 0, { livery: 5 }),
  ],
  glow: [
    P('none', 'None', 0, 0, { glow: 0 }), P('blue', 'Blue underglow', 320, 2, { glow: 0x2a6cff }),
    P('red', 'Red underglow', 320, 2, { glow: 0xff2a3c }), P('green', 'Green underglow', 320, 2, { glow: 0x2aff7a }),
    P('violet', 'Violet underglow', 380, 2, { glow: 0xb02aff }), P('amber', 'Amber underglow', 320, 2, { glow: 0xffb02a }),
  ],
};

/** What the car leaves the showroom with. */
export const STOCK = {
  block: 'i4', stroke: 'none', piston: 'cast', cam: 'stock', head: 'stock', intake: 'stock', throttle: 'stock',
  springs: 'stock', exhaust: 'stock', induct: 'none', boost: 'b0', ic: 'none', filter: 'stock', inject: 'stock',
  blend: '95', tune: 'stock', nos: 'none', rad: 'stock', box: 'man5', ratio: 'stock', final: 'f39', diff: 'lsd',
  layout: 'rwd', clutch: 'stock', tyre: 'street', wheel: '17', susp: 'stock', brake: 'stock', weight: 'full',
  kit: 'stock', wing: 'none', split: 'none', floor: 'none', paint: 'midnight', livery: 'none', glow: 'none',
};

export const find = (cat, id) => (PARTS[cat] || []).find(p => p.id === id) || (PARTS[cat] || [])[0];

/** Fuel the injectors can actually pass, in kilograms a second. */
export const fuelMax = (cc, cyl, duty) => cc * cyl * duty * .745 / 60 / 1000;

/**
 * Turn a set of choices into the spec the simulation runs. This is where a shopping list becomes a car.
 */
export function assemble(choices = {}, base = {}) {
  const c = { ...STOCK, ...choices }, g = k => find(k, c[k]).set, part = k => find(k, c[k]);
  const B = g('block'), st = g('stroke'), pi = g('piston'), cam = g('cam'), hd = g('head'), it = g('intake');
  const th = g('throttle'), sp = g('springs'), ex = g('exhaust'), ind = g('induct'), bo = g('boost'), ic = g('ic');
  const fi = g('filter'), inj = g('inject'), bl = g('blend'), tu = g('tune'), no = g('nos'), ra = g('rad');
  const bx = g('box'), rt = g('ratio'), fd = g('final'), df = g('diff'), ly = g('layout'), cl = g('clutch');
  const ty = g('tyre'), wh = g('wheel'), su = g('susp'), br = g('brake'), we = g('weight');
  const kt = g('kit'), wg = g('wing'), sl = g('split'), fl = g('floor');

  const stroke = B.stroke + (st.strokeAdd || 0), cyl = B.cyl;
  const boost = ind.induct === 'none' ? 0 : Math.min(bo.boost, ind.boostMax);
  const engine = {
    bore: B.bore, stroke, cyl, cr: pi.cr, flow: hd.flow, runner: it.runner,
    vePeak: B.vePeak + (cam.peak || 0), veWidth: B.veWidth + (cam.width || 0), veTop: .92, veScale: ex.veScale || 1,
    float: Math.round((B.float + (sp.floatAdd || 0)) * (st.floatMul || 1)),
    limit: Math.round(B.limit + (sp.floatAdd || 0) * .9 + (tu.limitAdd || 0)),
    induct: ind.induct, turboSize: ind.turboSize, compEff: ind.compEff, boost,
    ic: ic.ic || 0, icSoak: ic.icSoak ?? 6, intakeLoss: it.intakeLoss ?? th.intakeLoss,
    fuelMax: fuelMax(inj.cc, cyl, inj.duty), burn: tu.burn, fric: B.fric || 0,
    nos: no.nos || 0, meth: bl.meth || 0, inertia: cl.inertia,
  };
  const n = bx.gearsN, gears = [];
  for (let i = 0; i < n; i++) gears.push(+(rt.first * Math.pow(rt.last / rt.first, i / (n - 1))).toFixed(3));
  const tyre = { compound: ty.compound, width: ty.width, rim: wh.rim, profile: wh.profile, psi: 32, wantPsi: ty.compound === 'drag' ? 20 : 32, temp: 300, wear: 0 };
  const kg = [B, st, pi, cam, hd, it, th, sp, ex, ind, bo, ic, fi, inj, bl, tu, no, ra, bx, rt, fd, df, ly, cl, ty, wh, su, br, we, kt, wg, sl, fl];
  let mass = base.mass ?? 1310;
  for (const k of ['block', 'stroke', 'piston', 'cam', 'head', 'intake', 'throttle', 'springs', 'exhaust', 'induct', 'boost', 'ic', 'filter', 'inject', 'blend', 'tune', 'nos', 'rad', 'box', 'ratio', 'final', 'diff', 'layout', 'clutch', 'tyre', 'wheel', 'susp', 'brake', 'weight', 'kit', 'wing', 'split', 'floor']) mass += part(k).kg || 0;

  return {
    choices: c, engine,
    drive: { layout: ly.layout, loss: ly.loss, awdFront: ly.awdFront, box: bx.box, gears, final: fd.final, lsd: df.lsd, idle: 850, limit: engine.limit, flatfoot: tu.flatfoot || 0, tyre },
    body: {
      cdBase: (kt.cdBase || .34) + (fi.cdAdd || 0) + (ra.cdAdd || 0), width: kt.width, height: 1.36, fill: kt.fill,
      ride: su.ride, wing: wg.wing, ducktail: wg.ducktail || 0, splitter: sl.splitter, diffuser: fl.diffuser,
      smooth: (kt.smooth || 0) + (fl.smoothAdd || 0), widebody: kt.widebody || 0, nose: 'low',
    },
    tyre, tyreFront: { width: Math.round(ty.width * .92) }, mass, cg: ly.layout === 'fwd' ? .61 : ly.layout === 'awd' ? .53 : .48,
    cgHeight: su.cgHeight, wheelbase: base.wheelbase ?? 2.62, track: 1.52 + (kt.widebody ? .12 : 0),
    brake: br.brake, nosBottle: no.bottle || 0, fuelMix: { ron: bl.ron, eth: bl.eth, meth: bl.meth || 0 },
    look: { col: g('paint').col, rough: g('paint').rough, metal: g('paint').metal, shift: g('paint').shift, livery: g('livery').livery, glow: g('glow').glow, loud: ex.loud ?? .2, cyl, induct: ind.induct },
    tank: base.tank ?? 50, fuel: base.fuel ?? 42, heatSoakAdd: fi.heatSoakAdd || 0, rad: ra.rad, stiff: su.stiff,
    price: Object.keys(STOCK).reduce((s, k) => s + (part(k).price || 0), 0),
  };
}
