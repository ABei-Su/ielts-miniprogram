module.exports = function dependencyVersions() {
  return {
    wxServerSdk: require("wx-server-sdk/package.json").version,
    axios: require("axios/package.json").version,
    lodashUnset: require("lodash.unset/package.json").version,
    setAdapter: require("lodash.set/package.json").name,
    lodash: require("lodash/package.json").version,
  };
};
