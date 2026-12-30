import json,cv2,numpy as np
# id: face centre x,y ; window width (card widths)
F={'jackie-welles-pour-one-out-for-me':(.42,.285,.44),'viktor-vektor-sit-down-and-relax':(.45,.275,.40),'royce-psycho-on-the-edge':(.50,.27,.40),'yorinobu-arasaka-embracing-destruction':(.545,.215,.36),'goro-takemura-hands-unclean':(.50,.245,.36),'panam-palmer-nomad-cavalry':(.52,.225,.36),'v-corporate-exile':(.47,.235,.34),'wakako-okada-peace-and-harmony':(.52,.25,.36),'saburo-arasaka-stubborn-patriarch':(.55,.215,.34),'dexter-deshawn-off-the-grid':(.68,.235,.38),'muamar-reyes-el-capita-n':(.44,.20,.36),'v-streetkid':(.53,.24,.36),'johnny-silverhand-never-stop-fighting':(.5,.25,.4),'adam-smasher-metal-over-meat':(.5,.25,.4),'rogue-amendiares-preem-solo':(.43,.225,.34),'lucyna-kushinada-arasaka-prodigy':(.5,.25,.4),'judy-a-lvarez-braindance-maestro':(.5,.25,.4),'goro-takemura-losing-his-way':(.5,.25,.4),'meredith-stout-stone-cold-corpo':(.5,.25,.4),'sasha-yakovleva-won-t-let-you-down':(.5,.25,.4)}
T=[]
for k,(x,y,z) in F.items():
    im=cv2.imread(f'/tmp/gl/_p/{k}.jpg'); h,w=im.shape[:2]; f=cv2.resize(im,(200,279)); X0=int((x-z/2)*w);Y0=int((y-z*.42)*h); c=im[max(0,Y0):Y0+int(z*h),max(0,X0):X0+int(z*w)]; T.append(np.hstack([f,cv2.resize(c,(200,279))]))
while len(T)%5: T.append(T[0]*0)
cv2.imwrite('crop.jpg',np.vstack([np.hstack(T[i:i+5]) for i in range(0,len(T),5)]))
