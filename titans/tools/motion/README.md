# Sword moves from written descriptions

Rimebrand's cuts, parries, rolls and falls are made here. You write what a person does; NVIDIA Kimodo (2026) turns it into full body movement. It runs on a normal processor through [kimodo.cpp](https://github.com/localai-org/kimodo.cpp), about 35 seconds a move on four cores.

1. `bash setup.sh ~/kimodo` builds the program and fetches the model (about 6 GB).
2. `python3 make.py ~/kimodo moves.txt 1,2,3` makes three takes of every line in `moves.txt`.
3. `python3 -I ../moves.py ~/kimodo/takes ../../rime/assets/moves.bin` fits the takes named in `cuts.json` to the game's skeleton and packs them.

The descriptions are our own, and no move was copied from another game.

Licences: kimodo.cpp and Kimodo code Apache 2.0; model weights NVIDIA Open Model License; the text part is Built with Meta Llama 3 (Meta Llama 3 Community License). The SMPL-X weights are for research only and are not used. Only the finished movement is in this repository, not the model.
