"""Check the selected historical facts using independent arithmetic and source totals."""
from fractions import Fraction as F
import json, pathlib, subprocess
root = pathlib.Path(__file__).resolve().parents[1]
# Read the typed records, but do all numerical checks here with independent formulas.
data = json.loads(subprocess.check_output(
    ['node', '--input-type=module', '-e',
     "import * as data from './src/data.ts';console.log(JSON.stringify(data))"], cwd=root))
def rows(sport):
    result = data[sport]
    assert len(set(t['name'] for t in result)) == 4
    return result
for t, (won, attempts) in zip(rows('tennis'), [(67,95),(59,101),(43,85),(46,82)]):
    assert t['firstIn'] + t['secondA'] == attempts
    first = F(t['firstIn'], attempts)
    p = first*F(t['first'],t['firstIn']) + (1-first)*F(t['second'],t['secondA'])
    assert p == F(won, attempts)
    print(t['name'], p, 'deuce', float(p**2/(p**2+(1-p)**2)))
for t,(two,share) in zip(rows('basketball'),[(.5744,.4712),(.5677,.4404),(.5312,.4036),(.5608,.3514)]):
    assert abs((t['fg']-t['three'])/(t['fga']-t['threeA'])-two) < .0002
    assert abs(t['threeA']/t['fga']-share) < .0002
    assert abs(2*t['fg']+t['three']+t['ft']-t['ppg']) < .21
    assert 0<t['orb']<t['fga']-t['fg'] and 0<t['ft']<=t['fta'] and 90<t['poss']<105
for t,td,opp in zip(rows('football'),[41,53,62,62],[37,31,41,39]):
    assert t['rush']+t['pass']==td and t['oppRush']+t['oppPass']==opp
    for key in ('third','fourth','fg','oppFG'):
        assert 0 < t[key] <= t[{'fg':'fga','oppFG':'oppFGA'}.get(key,key+'A')]
for t,total,singles in zip(rows('baseball'),[6122,6124,6024,6056],[857,873,856,861]):
    assert t['ab'] + t['bb'] == total
    outs=t['ab']-t['hits']
    assert t['so']<=outs
    assert sum(t[k] for k in ['bb','hr','doubles','triples'])+outs+singles==total
print('Validated 16 participant records across 8 starts.')
