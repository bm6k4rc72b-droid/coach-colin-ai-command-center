import gzip,json,subprocess,sys,os
A='assets/'
W={ 'guns':('ombra-guns',{k:v for k,v in dict(g_rx_ar=1500,g_rx_ak=1300,g_rx_bull=1500,g_rx_prec=1400,g_rx_lmg=1400,g_rx_smg=1400,g_rx_sg=1400,g_rx_coil=1500,g_br_short=260,g_br_mid=260,g_br_long=260,g_br_heavy=280,g_br_flute=280,g_br_sg=260,g_br_sd=260,g_hg_rail=1500,g_hg_slim=1300,g_hg_wood=400,g_hg_poly=900,g_hg_skel=1200,g_hg_pump=300,g_mz_flash=160,g_mz_brake=120,g_mz_comp=140,g_mz_can=400,g_st_tele=700,g_st_fixed=600,g_st_wood=400,g_st_fold=300,g_st_prec=600,g_mg_20=300,g_mg_30=360,g_mg_curve=360,g_mg_smg=250,g_mg_amr=300,g_mg_drum=500,g_mg_box=300,g_mg_cell=400,g_op_iron=300,g_op_dot=450,g_op_holo=450,g_op_3x=500,g_op_lpvo=600,g_op_8x=600,g_op_smart=400,g_gp_std=200,g_gp_wood=300,g_gp_skel=200,g_ub_vert=150,g_ub_angle=12,g_ub_gl=200,g_lz_light=160,g_tg_std=60,g_pt_9=500,g_pt_45=500,g_pt_tech=500,g_pt_rev=600,g_sl_9=400,g_sl_45=400,g_sl_tech=500,g_ri_smg=300,g_ri_sg=300,g_wr_tape=500,g_wr_burlap=600,g_cm_skull=500,g_cm_tags=300).items()}),
 't1':('ombra-cars',dict(v_sedan=3000,v_suv=3000,v_sport=2800)),
 't2':('ombra-chase',dict(u_bus=2060,u_kiosk=972,u_lamp0=312,u_barr=500,u_scaf=720,u_hyd=244,u_drum=300)),
 't3':('ombra-night',dict(n_fence=262,n_trough=300,n_gen=1100,n_lpost=276,n_wind=1500,n_log=180)),
 't4':('ombra-strip',dict(v_juke=1500,v_safe=1400,v_slot=1400)),
 't5':('ombra-house',dict(h_chair=700,h_sofa=1000,h_desk=1500,h_table=1200,h_frame=600,h_bust=1000)),
 't6':('ombra-ship',dict(o_rack=2600,o_bunk=900,o_mess=700,o_pipes=500,o_turb=2400,o_cons=1600)),
 't7':('ombra-props',dict(o_truck=3600,o_crate=648,o_mast=1300,o_term=1600)),
 't8':('ombra-far',dict(o_case=700,o_lid=500,o_tree0=1000,o_tree1=1100)),
 't9':('stitch-kit',dict(p_stall=1400,p_brazier=284,p_rubble=900,t_oak=896,t_pine=267))}
for o,(src,w) in W.items():
    r=gzip.open(A+src+'.bin').read();H=json.loads(r[4:4+int.from_bytes(r[:4],'little')])
    miss=[k for k in w if k not in H]; assert not miss,miss
    a=['node','tools/slim.mjs',A+src+'.bin',A+f'marrow-{o}.bin']+[f'{k}={w.get(k,0)}' for k in H]
    print(o,subprocess.run(a,capture_output=True,text=True).stdout[:160])
