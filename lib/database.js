const fs = require('node:fs');
const path = require('node:path');

const dataDir = path.join(__dirname, '..', 'data');
const databasePath = path.join(dataDir, 'database.json');

function ensureDatabase() {
  fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(databasePath)) {
    writeDatabase({ users: [], tasks: [] });
  }
}

function readDatabase() {
  ensureDatabase();
  try {
    const data = JSON.parse(fs.readFileSync(databasePath, 'utf8'));
    if (!Array.isArray(data.users) || !Array.isArray(data.tasks)) {
      throw new Error('Formato do banco de dados inválido.');
    }
    return data;
  } catch (error) {
    throw new Error(`Não foi possível ler os dados persistidos: ${error.message}`);
  }
}

function writeDatabase(data) {
  fs.mkdirSync(dataDir, { recursive: true });
  const temporaryPath = `${databasePath}.${process.pid}.tmp`;
  fs.writeFileSync(temporaryPath, JSON.stringify(data, null, 2), { mode: 0o600 });
  fs.renameSync(temporaryPath, databasePath);
}

function getJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  fs.mkdirSync(dataDir, { recursive: true });
  const secretPath = path.join(dataDir, '.jwt_secret');
  if (!fs.existsSync(secretPath)) {
    fs.writeFileSync(secretPath, require('node:crypto').randomBytes(48), { mode: 0o600, flag: 'wx' });
  }
  return fs.readFileSync(secretPath, 'utf8');
}

module.exports = { readDatabase, writeDatabase, getJwtSecret };
