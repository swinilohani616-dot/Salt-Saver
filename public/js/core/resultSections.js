/**
 * Which search results are shown first and which are folded away. The API marks every group and
 * every other product with saltMatch: 'only' (just the searched salts), 'combination' (other salts
 * added) or null (found by its own name). A combination is never shown among the medicines that
 * are the salt alone; when nothing is the salt alone, the combinations are shown open instead.
 *
 * @param {{groups:Array<{saltMatch?:string|null}>, other:Array<{saltMatch?:string|null}>}} body
 */
export function resultSections(body) {
  const isCombination = (x) => x.saltMatch === 'combination';
  const main = body.groups.filter((g) => !isCombination(g));
  const other = body.other.filter((p) => !isCombination(p));
  const combinations = body.groups.filter(isCombination);
  const otherCombinations = body.other.filter(isCombination);
  return {
    main,
    other,
    combinations,
    otherCombinations,
    onlyCombinations: !main.length && !other.length && (combinations.length + otherCombinations.length) > 0,
  };
}
