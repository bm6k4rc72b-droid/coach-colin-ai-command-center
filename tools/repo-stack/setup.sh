#!/usr/bin/env bash
# Fetches the 38 repositories from the phone photos at the exact versions used, into tools/repo-stack/vendor/ (not committed).
#   tools/repo-stack/setup.sh            all of them (several GB)
#   tools/repo-stack/setup.sh nyc weeds  only those whose name contains one of these words
# This downloads source code only. It does not run anyone's installer or fetch AI model weights. See README.md.
set -uo pipefail
cd "$(dirname "$0")"; mkdir -p vendor
REPOS=(
  "georocket/new-york-city-model-enhanced 5074b74fd0664f7e9fc610a5003558ccc9e8c2a4"
  "tordanik/OSM2World aa80f522aa1eb66980aa60e5ff4884ed9553b5fd"
  "tordanik/OSM2World-default-style 856826fb49466dcc35ef03706b9795695586e577"
  "ziggy2socks/isometric-permits e91e220059faa8265d3ff37f1427bc6f55abbae2"
  "joshgreenman1973/nyc-sidewalk-sheds ef8ffb78d35b3c85011ca5fb178a02f73ca24bc1"
  "TensorWorks/PixelStreamingCloudGuide 56277794f1bafb932a43f5a58d168d8a7b99d2a0"
  "louis-fiori/aws-ue5-pixel-streaming 0e9e89a8011b957d75467accb437ea6f9f3ef8d0"
  "arcurrated/flutter-unreal-viewer 339921f3f6afb8e3b2ae8d9ba14d88d51e18b1e7"
  "renamedquery/smartphoneremote_ue5 32b994262f94e298c711084920ff1531b794fbb7"
  "KarthiAkilz/Intuitive-3d-control-system 5d985414a82e842f8609121e061ccea4c9a81d70"
  "erincatto/box2d 3fb7f9d72d4c0ac653cce9f184add2610074ebe3"
  "google-deepmind/mujoco 7cc70c801112f1403d0f6bf2c833f93d506524c7"
  "godot-jolt/godot-jolt 7f225894706bb923e9ab9e9c73152b71880c5a83"
  "maxliebscher/WeedsJS 2a9836fba9e8be45bd064ad9009c32b55ae77c96"
  "henney1000/3d-character-mocap-pipeline 0dc53cf3c87c26e08297d9bc3c8403603b6c69c1"
  "earthtojake/swingverse 3760bcda05e98f475e29cfc59ce270ed858d2ac5"
  "GameFXAI/reverse-animate-anything 5aeda9f079b69ca29a35e393e7db809dea974b2b"
  "NVIDIA-Omniverse/PhysX f87feb8a733d81fe168e427656bdcc11be104187"
  "bulletphysics/bullet3 cf334e55189076776ae77acdc356d52f65df3020"
  "dimforge/rapier 475caa3ff4646fd9a796b67d14116256f4962bc7"
  "ch-bas/rocketbox-threejs f0203b991d1ec3267fd05284efdf3f16c5f256f5"
  "Tencent-Hunyuan/Hunyuan3D-2.1 cb8965df64dd1b462fd77cbe86d7728e6b2e23ef"
  "VAST-AI-Research/UniRig 6793c6640ff01c8fb389f3993434124bb43d2933"
  "Tencent-Hunyuan/HY-Motion-1.0 c71ea6c694d8f221c742ff435d9447fa88f91707"
  "microsoft/TRELLIS.2 75fbf0183001ed9876c8dbb35de6b68552ee08bd"
  "bevyengine/bevy 2ff3ec1f611bb623080508fa840fd5dfab6f60b0"
  "BabylonJS/Babylon.js 75d126b89abf3d6f2bdd5161654b24914db6bcb4"
  "OpenCut-app/OpenCut e668010778568641babef2cc40be4703ae6916d6"
  "harry0703/MoneyPrinterTurbo 2952bc1e2fd38cc237ac855c7c6bf246d5f07598"
  "Wan-Video/Wan2.2 1ea34ff48f87168174e12956e200b1d908b1c5ff"
  "Lightricks/LTX-Video 50f0aef1297574a4b29acbdb874e3a363a6d5f2e"
  "MeiGen-AI/InfiniteTalk 50aa0a94184315407a991ae804d9b58d6d311ba8"
  "mifi/lossless-cut 9a66f96f729d1389999758660c51b8392e8ddbd2"
  "ByteDance-Seed/SeedVR e4de8c24441a67e1b7df56abea10645059bb1185"
  "sparkjsdev/spark 6af54f082c6d11a39418e6ca50a17bccb45170c6"
  "playcanvas/supersplat ad944eb8aca6eb0eff8c8e9f0e1848b269761b13"
  "DaxingVFX/UE-VFX-Skill 176b3c44a43d933f8e6cb53914dd6aafa8838a21"
  "c2h5oh0802/photo-to-playable-metahuman aa5bff8ccbb511be1fd0d727c0b0c1637268ecd7"
)
bad=0
for e in "${REPOS[@]}"; do
  r=${e% *}; c=${e#* }; d="vendor/${r/\//__}"
  if [ $# -gt 0 ]; then hit=0; for w in "$@"; do case "${r,,}" in *"${w,,}"*) hit=1;; esac; done; [ $hit = 1 ] || continue; fi
  [ -d "$d/.git" ] || { git init -q "$d" && git -C "$d" remote add origin "https://github.com/$r.git"; }
  if GIT_LFS_SKIP_SMUDGE=1 git -C "$d" fetch -q --depth 1 origin "$c" && GIT_LFS_SKIP_SMUDGE=1 git -C "$d" -c advice.detachedHead=false checkout -q "$c"; then echo "ok    $r"; else echo "FAIL  $r"; bad=1; fi
done
exit $bad
