#!/bin/bash
# film.sh frames_dir   cleans the frames of tools/film.py, lays the sound under them and writes assets/film/open.mp4. Run from titans/
F=$1; O=ombra/assets/sfx; RI=rime/assets/sfx; S=stitch/assets/sfx; mkdir -p stitch/assets/film
ffmpeg -v error -y -framerate 24 -i $F/%04d.png -ss 6 -i stitch/assets/mus/x_title.mp3 -i $RI/braam1.mp3 -i $O/whip1.mp3 -i $O/thun1.mp3 -i $O/thun2.mp3 -i $O/rumble.flac -i $O/flyby1.mp3 -i $S/crash1.mp3 -i $O/toll.mp3 -i $S/throw1.mp3 -filter_complex "
[0:v]nlmeans=s=6:p=5:r=13,hqdn3d=1.5:1.5:5:5,scale=1280:540:flags=lanczos,unsharp=5:5:.6,noise=alls=4:allf=t,fade=in:0:14,fade=out:278:10,format=yuv420p[v];
[1:a]volume=.9,afade=t=in:st=0:d=0.6,afade=t=out:st=11:d=1[a1];[2:a]adelay=3950|3950,volume=.9[a2];[3:a]asetrate=26000,aresample=44100,adelay=500|500,volume=.8[a3];[4:a]adelay=1700|1700,volume=.6[a4];[5:a]adelay=5400|5400,volume=.7[a5];[6:a]atrim=0:12,volume=.45[a6];[7:a]adelay=8000|8000,volume=.8[a7];[8:a]adelay=10080|10080,volume=1.2[a8];[9:a]adelay=4300|4300,volume=.6[a9];[10:a]adelay=7450|7450,volume=.8[a10];
[a1][a2][a3][a4][a5][a6][a7][a8][a9][a10]amix=inputs=10:normalize=0,volume=-5dB,alimiter=limit=.92,apad,atrim=0:12[a]" -map "[v]" -map "[a]" -c:v libx264 -preset slow -crf 25 -c:a aac -b:a 128k -movflags +faststart stitch/assets/film/open.mp4; ls -la stitch/assets/film
