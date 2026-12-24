from cards import *
P=(206,196,178);K=(24,21,20);R=(168,34,28)
# sold card = diskette: dark stock, metal-ink shutter, paper label
im=sheet();d=ImageDraw.Draw(im);d.rectangle((26,26,603,853),fill=(33,31,31))
for i in range(0,60):d.line((26,40+i*14,603,40+i*14),fill=(40,37,37),width=2)
d.rounded_rectangle((150,30,480,330),10,fill=(112,106,98));d.rectangle((365,60,425,300),fill=K);d.line((165,30,165,330),fill=(150,143,132),width=3)
d.rectangle((70,470,560,840),fill=P);d.rectangle((70,470,560,540),fill=R);txt(d,(90,506),'EDDIE',B7,58,P,'lm',8);txt(d,(315,655),'€$ 1',B7,190,K,'mm')
for i in range(3):d.line((92,762+i*24,538,762+i*24),fill=(150,140,124),width=2)
finish(im,4).resize((420,587),Image.LANCZOS).save('/home/claude/t1/demo/c-disk.webp',quality=88)
# key card, wide pass
w,h=630,880;im=sheet();d=ImageDraw.Draw(im);d.rectangle((26,26,603,853),fill=R);d.rectangle((26,26,603,190),fill=(30,28,28));d.rectangle((60,70,570,140),fill=(12,11,11))
txt(d,(60,560),'EXECUTIVE',B7,104,P,'ls',6);txt(d,(62,622),'FLOOR ACCESS',B6,46,P,'ls',6);d.rectangle((60,250,210,370),fill=(190,160,96));
for y in(290,330):d.line((60,y,210,y),fill=(110,90,50),width=4)
d.line((135,250,135,370),fill=(110,90,50),width=4)
for i,b in enumerate([3,6,2,8,3,3,7,2,5,3,8,2,4,6,2,3,7,3]):
    x=60+sum([3,6,2,8,3,3,7,2,5,3,8,2,4,6,2,3,7,3][:i])*3+i*9;d.rectangle((x,700,x+b*3,800),fill=K)
finish(im,7).resize((420,587),Image.LANCZOS).save('/home/claude/t1/demo/c-key.webp',quality=88)
