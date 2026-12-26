import onnxruntime as o,numpy as np,cv2,sys
S=o.InferenceSession('/home/claude/ml/isnet.onnx',providers=['CPUExecutionProvider']); G=None
def mask(bgr,general=False):
    global G
    s=S
    if general:
        G=G or o.InferenceSession('/home/claude/ml/isnetg.onnx',providers=['CPUExecutionProvider']); s=G
    im=cv2.cvtColor(bgr,cv2.COLOR_BGR2RGB); im=cv2.resize(im,(1024,1024)).astype(np.float32); im/=im.max()
    im=im-np.array([.485,.456,.406],np.float32) if not general else im-.5
    p=s.run(None,{s.get_inputs()[0].name:im.transpose(2,0,1)[None]})[0][0,0]; p=(p-p.min())/(p.max()-p.min()+1e-6)
    return cv2.resize((p*255).astype(np.uint8),(bgr.shape[1],bgr.shape[0]))
