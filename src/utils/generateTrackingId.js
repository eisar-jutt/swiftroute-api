const { randomInt } = require('crypto');

module.exports = () => `TRK-${randomInt(100000, 1000000)}`;
