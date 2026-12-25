# archify: software diagrams that walk through themselves

**Use it for** software and tech explainers and SaaS product ads: a diagram of a system (services, queues, databases, the path a request takes) built from the real source, then played as a walk-through clip. **Not for** story diagrams, maps or anything not made of software: those are `diagram.mjs` (guides/vfx.md, "Diagrams") or the map tools.

**Licence and install.** Free and open source (Apache-2.0, [tt-a1i/archify](https://github.com/tt-a1i/archify)). Install it from its repository by hand, with the maker's yes (`toolbox.mjs vet tt-a1i/archify` first). It suggests installing by having an AI read its llms.txt; Odysseus installs from the repository instead, so what runs is what was read. It checks for updates once a day: turn that off on a render machine if its README says how.

**How it runs.** It reads the project's code and draws the parts and links it finds, checking each box against the source so nothing is invented. Its story mode exports the walk-through as a video.

## Method inside an Odysseus project

1. **The script first.** The walk-through follows the lines of the script, one step per line, in the order they are said.
2. **Build the diagram from the real code,** never from a description. A box the source does not have is cut.
3. **Export the walk-through** at the film's frame rate and size, captions off: Odysseus's own captions and grade go on in the edit.
4. **Cut it in like any shot:** match the fps and grade (`guides/colour.md`), give each move a sound hit, and run the frame checks on it with the rest.

## Pitfalls

A diagram of everything (show the path the line talks about). Its own captions left on, then Odysseus's on top. A frame rate that does not match the film's.

## Styles it makes best

Tech explainers, product walk-throughs, developer channels, SaaS ads.
