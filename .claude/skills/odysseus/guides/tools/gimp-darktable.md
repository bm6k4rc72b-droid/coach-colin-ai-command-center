# GIMP and darktable: editing real photos and stills

**Optional.** Most pictures in Odysseus are generated or rendered and need no photo editor. Offer these when the maker brings real photos: a thumbnail built from their own photo, reference photos for a character or a place, a scanned drawing, or stills that need a quick fix.

**Use them for**
- **GIMP:** cutting out, retouching, compositing layers, text and thumbnails by hand, fixing one frame.
- **darktable:** developing camera photos (RAW or JPEG): exposure, colour, white balance, crop, the same look on a batch of photos.

**Not for** moving pictures (Resolve, Natron), or a cut-out that `rembg` already does in code.

**Licence and install.** Both open source (GPL-3.0): https://www.gimp.org and https://www.darktable.org. Small installs.

**How Claude drives them.** GIMP runs batch scripts without a window (gimp-console with Script-Fu or Python-Fu). darktable exports from the command line: `darktable-cli photo.raw photo.xmp out.jpg`, so a look saved once (the `.xmp`) is applied to every photo the same way. Claude writes the batch; the maker does the hand work.

## Method

1. **darktable first for camera photos:** develop one photo to the look card, save its style, apply it to all, export at full size.
2. **GIMP for the hand work:** cut-outs, cleanup, text, a thumbnail at 1280x720 (or the platform's size).
3. **Check** a thumbnail at phone size and against the safe areas (`guides/publishing.md`); check a reference photo against the character sheet.

## Pitfalls

Editing a small JPEG instead of the original; over-sharpened or over-saturated photos (the glossy look); a thumbnail whose words sit under the platform's buttons.
