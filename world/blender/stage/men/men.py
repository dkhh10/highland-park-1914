"""The three prototype men: invented people. Face = seed and index into random coefficients of the
ICT identity space (never fitted to a photograph). Build, age and dress are estimates within the
sourced shares (docs/showpiece/facts_men.md)."""
MALE = [-1.0, -1.1, 1.1, 0.1, 1.1]
MEN = {
    "A": dict(age=24, height=1.735, face=(11, 5), body={"caucasian-male-young": 1.0, "universal-male-young-averagemuscle-minweight": .25, "universal-male-young-maxmuscle-averageweight": .25}, clip="work", outfit=dict(trousers={}, shirt=dict(sleeve="rolled"), braces={})),
    "B": dict(age=52, height=1.70, face=(11, 9), body={"caucasian-male-young": .6, "caucasian-male-old": .4, "universal-male-young-maxmuscle-averageweight": .6, "universal-male-young-averagemuscle-maxweight": .2}, clip="walk", outfit=dict(trousers=dict(hip=.15), shirt=dict(sleeve="rolled"), waistcoat={})),
    "C": dict(age=44, height=1.68, face=(11, 13), body={"caucasian-male-young": .35, "caucasian-male-old": .65, "universal-male-old-averagemuscle-maxweight": .45}, clip="push", outfit=dict(trousers=dict(hip=.14), shirt=dict(sleeve="long"), apron={})),
}
