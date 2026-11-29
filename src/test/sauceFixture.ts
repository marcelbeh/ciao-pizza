import {fermentationFixture} from './fermentationFixtures';
import {calculateFormula} from '../core/dough/forno';
import {assertSession} from '../core/session/model';
export function sauceFixture(count=6,now=Date.now()){const s=fermentationFixture('cold',now);s.monitor.formula.count=count;s.monitor.yeastGrams=calculateFormula(s.monitor.formula).ingredients.yeast;assertSession(s);return s}
