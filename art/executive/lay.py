# all positions in cm, y up. Both layouts share the same parts, placed differently.
S={'L':dict(w=96,h=42.75,px=2496,rim=(-34.5,34.5,-14.2,40,4.5),proj=(0,10.2),units=[(-8.6,-6.6),(0,-6.6),(8.6,-6.6)],bank=(21.7,12.4),relic=(-23.2,8.6),rs=8.4,dice=(-19.2,-6.2),leg=(-28,-6.2),end=(23,-6.2),lamp=(-34,16)),
   'P':dict(w=40,h=78,px=1200,rim=(-15.9,15.9,-20.4,60,2.6),proj=(0,25.4),units=[(-8.6,9.6),(0,9.6),(8.6,9.6)],bank=(0,1.4),relic=(-12.2,19.0),rs=5.0,dice=(-1.1,-12.4),leg=(-10.6,-12.4),end=(9.6,-12.4),lamp=(-17,34))}
UW,UH=6.7,9.2          # unit well
BW,BH=23.6,4.2;SW=4.5  # bank plate, slot step
LW,LH=7.2,9.8          # legend vault opening
EW,EH=10.2,12.2        # end turn plate
DX,DY=3.6,3.9          # dice grid
PR=8.4;GR=6.45         # projector radius, gig ring radius
import math
GIG=[(-GR*math.sin(math.radians(a)),-GR*math.cos(math.radians(a))) for a in (65,39,13,-13,-39,-65)]
