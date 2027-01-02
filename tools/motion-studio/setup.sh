#!/usr/bin/env bash
# Fetches the 20 motion-design repositories from reel Dhpa0oUy-SU at the exact versions reviewed, into tools/motion-studio/vendor/ (not committed).
#   tools/motion-studio/setup.sh                 all 20 (about half a gigabyte)
#   tools/motion-studio/setup.sh icon-design     only those whose name contains one of these words
# Downloads source only: it runs nobody's installer. Large example videos are left out. See README.md.
set -uo pipefail
cd "$(dirname "$0")"; mkdir -p vendor; export GIT_LFS_SKIP_SMUDGE=1
echo '{"private":true}' > vendor/package.json  # keeps this project's "type": "module" from breaking the tools' own scripts
REPOS=(
  "remi-kailli/blender-procedural-animation-skill 66dc2e977c1fe51909d8094ee3bf30cf3f02d93e"
  "Hash-7777/Opus-5.6_blender_motion_graphics_skill b207a9143e651bec52ce9b4399ba533d9136b594"
  "Leonxlnx/cinetic-films 7496e94cd1d2ebfa745b1ce98877bf2b50c84b8a"
  "Felpborges/motion-3d-por-referencia b1d7961e6831204b30e8b6ba460e89ba082963eb"
  "Vieeeeeee/design-skills efc7a02ee7acb73760abcae6574fd9ec420e155f"
  "qianyushen/fonter-skill d992a1f61d0356eeffea684287cfcf40a4c5e5dd"
  "usmanmahfooz/claude-3d-animator 94a56ef1d6c90b6aac7c0bfc37e14917edc07e37"
  "DanteboIz420/immersive-section-skill ff352f733b12d7769806bb68f2d31861d750ace7"
  "mysteropodes/nemo-for-blender 4413628b5573d6076e9c1f8b3b5ec602f8704a18"
  "tensorlabtech/image-pro-max aab1658ba77c5d7cf1b50dbe50b7862e6b94a912"
  "Phantom-Con-Artist/unparalleled-motion-design 180c1ff01fe61a95466b5a5c8305eec2894061ce"
  "Rudywizz/rudywizz-motion 873ba8b2aed7ac9384f13d1512cf9814e8b22065"
  "21ar/open-ui 0893fb620189901d166da397217be5c59f8223b1"
  "amirmushichge/blender-cinematic-loops 917a4d72e690675896f2bd01255b315871838a45"
  "Jaksenc/icon-design da41f91f2d72e467571eb4332a8c0d113279b795"
  "Correr-Zhou/code2image-master 0f0dd1d43d33c05e50b15a16d9d969117128ad6f"
  "boraiks/illustrate 62929b7c74119796434235e9c6c850e761c99bcc"
  "aimrdy/dotta-experiments 723a16424dc9f146b3f53aeacc255a2e074b400f"
  "Chrixtia/open-mograph dfc55ec783ace3eaed44cdbf1e5c7a3ee9b0fa0e"
  "oil-oil/oil-video 85433c10b3b6490fc141c60989be77d7478a297b"
)
one() {
  r=${1% *}; c=${1#* }; d="vendor/${r#*/}"
  [ -d "$d/.git" ] || { git init -q "$d"; git -C "$d" remote add origin "https://github.com/$r.git"; }
  case $r in
    */cinetic-films) p=('/*.md' '/LICENSE' '/cinetic-studio/');;                       # the 42 fan-made ads are 1.9 GB
    */open-ui) p=('/*' '!/library/' '/library/*.md' '/library/*.json' '/library/by-app/_taxonomy/');;  # 2.5 GB of app recordings
    */claude-3d-animator) p=('/*' '!/docs/');;                                         # 440 MB of previews
    */code2image-master) p=('/*' '!/examples/');;
    *) p=('/*');;
  esac
  git -C "$d" sparse-checkout set --no-cone "${p[@]}" '!*.mp4' '!*.mov' '!*.webm'
  if git -C "$d" fetch -q --depth 1 --filter=blob:none origin "$c" && git -C "$d" -c advice.detachedHead=false checkout -q "$c"; then echo "ok    $r"; else echo "FAIL  $r"; return 1; fi
}
export -f one; pick=()
for e in "${REPOS[@]}"; do
  if [ $# -gt 0 ]; then hit=0; for w in "$@"; do case "${e,,}" in *"${w,,}"*) hit=1;; esac; done; [ $hit = 1 ] || continue; fi
  pick+=("$e")
done
[ ${#pick[@]} -gt 0 ] || { echo "no repository matches: $*"; exit 1; }
printf '%s\0' "${pick[@]}" | xargs -0 -P 5 -I{} bash -c 'one "$1"' _ {}
