const { removeOwnedRunner } = require("../runners/docker-runner");
removeOwnedRunner(process.argv[2]).then(result => console.table(result)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
