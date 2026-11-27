// URLSearchParams mantém os IDs de option[ID], inclusive IDs pequenos.
module.exports = function parseQuery(raw) {
  const result = Object.create(null);
  for (const [key, value] of new URLSearchParams(raw)) {
    const option = /^option\[([^\]]+)\]$/.exec(key);
    let target = result;
    let field = key;
    if (option) {
      if (result.option === undefined) result.option = Object.create(null);
      if (!result.option || typeof result.option !== 'object') { result.option = null; continue; }
      target = result.option;
      field = option[1];
    }
    target[field] = Object.hasOwn(target, field) ? [target[field], value] : value;
  }
  return result;
};
