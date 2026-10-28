const builtIn = require("../data/lessons");
const { store } = require("./store");
function all() {
  return builtIn.concat(store().read().customLessons || []);
}
module.exports = { all, builtIn };
