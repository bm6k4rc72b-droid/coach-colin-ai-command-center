# MetaHuman: near-real people inside Unreal

**Use it for** a near-real person who must look the same in every shot: a narrator, a historical figure redrawn as an invented person, a crowd's hero. **Not for** stylised or cartoon people (Blender, MPFB or a drawn style), or a real person's likeness (never, without their written permission).

**Licence and install.** Free with Unreal Engine; MetaHumans are made in the MetaHuman Creator and used in Unreal (`guides/tools/unreal.md`). Check its licence in `scripts/fresh.json` ("Free tool licences") before a paid job. Heavy: each MetaHuman adds gigabytes and needs a strong graphics card.

## Method

1. **Design an invented face** in MetaHuman Creator from the presets and blend controls; match the key still's age, build and mood, not a real person.
2. **Bring it into the project** and drop the Blueprint into the level.
3. **Dress:** MetaHuman clothing, or garments from Blender fitted to its body.
4. **Body motion:** Mixamo or the Unreal sample animations retargeted to the MetaHuman skeleton (`guides/tools/mixamo.md`), or hand keys in Sequencer.
5. **Face and voice:** MetaHuman Animator turns a phone video of the maker's own face into the character's performance; Live Link Face (iPhone) records it live. With no capture, keep the face calm and the shot wide, or use the voice to drive the jaw only. Rhubarb mouth shapes (`guides/tools/rhubarb.md`) suit stylised faces better than near-real ones.
6. **Light the face** with a soft key and a rim: near-real skin falls into the uncanny under flat light.
7. **Test still** of the close-up before any render: eyes, teeth and hair are where it breaks.

**Out of Unreal.** [creategamecharacters/metahuman-to-glb](https://github.com/creategamecharacters/metahuman-to-glb) (MIT; licence read 2026-12-21, not run here) takes a MetaHuman into Blender or three.js as a GLB with its face shapes. Read Epic's MetaHuman licence first: it limits where a MetaHuman may be rendered. To drive a Blender face from the maker's own iPhone capture: `guides/local-ai.md`, "Your own face drives a character".

## Pitfalls

Dead eyes (add small eye darts and blinks every 2 to 6 seconds); hair that flickers at a distance; the same face for every background person (make three or four); lips that do not match the words (wide shot, or real face capture); a real person's likeness by accident (compare with the reference and change it).

## Styles it makes best

`cinematic-photorealism`, `photoreal-reconstruction`, `talking-head` (an invented presenter), and any near-real `cinema` style whose key still has a person in it.
