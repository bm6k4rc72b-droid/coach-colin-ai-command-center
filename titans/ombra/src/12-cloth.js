// People read as people: weave and folds in their clothes, a sky edge round them, light bounced up off the ground, and no part of anyone a flat black.
const CLO = { sky: { value: 1 }, fill: { value: .55 } };
{ const was = paint; paint = o => { const m = was(o); if (!o || !o.fine) return m; const b = m.onBeforeCompile; m.onBeforeCompile = s => { b(s); s.uniforms.uSkyE = CLO.sky; s.uniforms.uFill = CLO.fill; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSkyE, uFill;')
  .replace('float roughnessFactor = fR;', `float cl = step(abs(vM.y - .15), .025) + step(abs(vM.y), .012) * step(.80, vM.x) * step(fSk, .5) * step(vM.z, .02); cl = min(cl, 1.); float cD = length(vViewPosition);
    if (fSk < .5) { float lm = dot(diffuseColor.rgb, vec3(.3, .6, .1)); diffuseColor.rgb += vec3(.017, .018, .020) * smoothstep(.045, .0, lm) * step(vM.z, .02); }
    if (cl > .5) { float kF = smoothstep(11., 2.5, cD), kW = smoothstep(2.6, .7, cD); if (kF > .01) { vec3 q = vP + (vec3(n3(vP * 5.), n3(vP * 5. + 11.), n3(vP * 5. + 23.)) - .5) * .09; float a = 1. - abs(n3(q * vec3(9., 21., 9.) + 3.) * 2. - 1.), c = 1. - abs(n3(q * vec3(19., 44., 19.) + 17.) * 2. - 1.); a = a * a * a; c = c * c * c; float f = a * .75 + c * .35; fH += f * .0030 * kF; diffuseColor.rgb *= 1. + (f - .30) * .55 * kF; }
      if (kW > .01) { vec2 th = vec2(vP.y * 1500., (vP.x + vP.z) * 1500.); float w = sin(th.x) * sin(th.y), aa = smoothstep(2.6, .8, fwidth(th.x) + fwidth(th.y)); diffuseColor.rgb *= 1. + w * .16 * kW * aa; } fR = max(fR, .62 - .30 * uWet); }
    float roughnessFactor = fR;`)
  .replace('float rm = pow(1. - clamp(dot(normal, geometryViewDir), 0., 1.), 3.);', `float nv = clamp(dot(normal, geometryViewDir), 0., 1.), rm = pow(1. - nv, 3.); { vec3 upV = normalize(vec3(viewMatrix[1][0], viewMatrix[1][1], viewMatrix[1][2])); float dn = .5 - .5 * dot(normal, upV); outgoingLight += diffuseColor.rgb * (1. - metalnessFactor) * ambientLightColor * uFill * (.45 + .75 * dn) * vec3(1.06, 1., .92); outgoingLight += cl * pow(1. - nv, 2.2) * (diffuseColor.rgb * .8 + .012) * (ambientLightColor + .25);
    #if NUM_DIR_LIGHTS > 0
    float bk = max(0., dot(-geometryViewDir, directionalLights[0].direction)); outgoingLight += directionalLights[0].color * uSkyE * pow(1. - nv, 4.) * (.012 + .10 * bk * bk) * (.35 + diffuseColor.rgb * 2.2) * smoothstep(-.35, .35, dot(normal, directionalLights[0].direction) + .25);
    #endif
    }`); }; return m; }; }
