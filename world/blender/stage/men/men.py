"""The three prototype men: invented people. Face = seed and index into random coefficients of the
ICT identity space (never fitted to a photograph). Build, age and dress are estimates within the
sourced shares (docs/showpiece/facts_men.md)."""
MALE = [-1.0, -1.1, 1.1, 0.1, 1.1]
MEN = {
    "A": dict(age=24, height=1.735, face=(11, 5), body={"caucasian-male-young": 1.0, "universal-male-young-averagemuscle-minweight": .25, "universal-male-young-maxmuscle-averageweight": .25}, expr={"browDown_L": .15, "browDown_R": .1, "eyeSquint_L": .3, "eyeSquint_R": .3, "eyeBlink_L": .38, "eyeBlink_R": .38, "mouthPress_L": .2, "mouthPress_R": .15}, gaze=(0, 26), clip="work", outfit=dict(trousers={}, shirt=dict(sleeve="rolled"), braces={})),
    "B": dict(age=52, height=1.70, face=(11, 9), body={"caucasian-male-young": .6, "caucasian-male-old": .4, "universal-male-young-maxmuscle-averageweight": .6, "universal-male-young-averagemuscle-maxweight": .2}, expr={"browDown_L": .2, "browDown_R": .3, "eyeSquint_L": .25, "eyeSquint_R": .3, "eyeBlink_L": .12, "eyeBlink_R": .12}, gaze=(3, 4), clip="walk", outfit=dict(trousers=dict(hip=.21), shirt=dict(sleeve="rolled", stud=True), waistcoat={})),
    "C": dict(age=44, height=1.68, face=(11, 13), body={"caucasian-male-young": .35, "caucasian-male-old": .65, "universal-male-old-averagemuscle-maxweight": .45}, expr={"browDown_L": .45, "browDown_R": .35, "eyeSquint_L": .45, "eyeSquint_R": .4, "eyeBlink_L": .1, "eyeBlink_R": .13, "mouthPress_L": .4, "mouthPress_R": .5, "cheekSquint_L": .2, "cheekSquint_R": .2}, gaze=(-4, 5), clip="push", outfit=dict(trousers=dict(hip=.20), shirt=dict(sleeve="long"), apron={})),
    "D": dict(age=20, height=1.775, face=(11, 2), body={"caucasian-male-young": 1.0, "universal-male-young-averagemuscle-minweight": .55, "universal-male-young-minmuscle-averageweight": .15}, expr={}, clip="walk", outfit={}),   # thin youth, crowd only
}
