from g18k import *; from g19c import sheet2
sheet2([mix(79,['guts'],1),mix(4,['guts','night'],1)],[mix(55,['guts']),mix(72,['guts','zhuo']),mix(46,['guts','night'],sw=1),mix(99,['guts'],1)],'kit/17 Guts.jpg')
sheet2([mix(79,['night'],1),mix(4,['night','guts'],1)],[mix(55,['night']),mix(72,['night','zhuo'],1),mix(46,['night','guts'],sw=1),mix(99,['night'],1)],'kit/19 Dying Night.jpg')
# are the blades pixel for pixel the approved ones?
from whole import mantis as M0
a=mix(79,[],1); b=table(); b=np.clip(over(blades(b,0),card(79)),0,1); m=(XX<OX-20)|(XX>OX+606); w=mix(79,['guts'],1); reg=m&(YY>OY+60)&(YY<OY+800); print('blade area same as approved:',float(np.abs(w-a)[reg].max()))
A=cv2.imread('send/Mantis Blades on the card.jpg')[:930,:868]; B=cv2.imread('old17.jpg')[:1180,1086:]; C_=(w[60:-170]*255).astype(np.uint8); h=820; f=lambda t:cv2.resize(t,(int(t.shape[1]*h/t.shape[0]),h),interpolation=cv2.INTER_AREA); cv2.imwrite('v.jpg',np.hstack([f(A),f(B),f(C_)]),[1,92])
