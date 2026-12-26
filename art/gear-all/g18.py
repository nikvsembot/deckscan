from ghol import *
if not os.path.exists('zhuo_src.png'): newest('zhuo_src.png')
im=cv2.imread('zhuo_src.png'); P_=piece_light(im)
fill=np.maximum.reduce([poly(im.shape,[(562,99),(664,66),(1160,68),(1165,101)]),poly(im.shape,[(985,140),(1205,140),(1205,172),(985,172)]),poly(im.shape,[(1190,150),(1284,152),(1290,192),(1190,196)]),poly(im.shape,[(572,148),(604,134),(610,176),(584,180)])]); P_[...,3]=np.maximum(P_[...,3],G(fill,.8))
# red: the real red parts, and the barrel mouths that glow red on the card
c=P_[...,:3]; rr=ss(.03,.13,c[...,2]-np.maximum(c[...,0],c[...,1])); X_=np.arange(im.shape[1])[None,:].astype(np.float32); tip=ss(1222,1250,X_)*(np.arange(im.shape[0])[:,None]>150); rr=np.maximum(rr,tip*np.ones(im.shape[:2],np.float32))*P_[...,3]; rr=G(cv2.dilate(rr.astype(np.float32),np.ones((3,3))),1.)
l_=c.max(2); P_[...,:3]=c*(1-rr[...,None])+np.stack([l_*.25,l_*.12,np.clip(l_*1.2+.35,0,1)],2)*rr[...,None]
Z=prep(P_,lift=.40)
if __name__=='__main__':
    print(im.shape,Z[1]); q=P_[...,:3]*P_[...,3:]+V(.5,.2,.5)*(1-P_[...,3:]); cv2.imwrite('v2.jpg',(q*255).astype(np.uint8)); sheet(lambda o:put(o,Z,-27,836,640),'kit/18 Zhuo.jpg')
