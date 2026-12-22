'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { DEFAULT_PREFERENCES } = require('./preferences');
const DEFAULTS = { settings: { ...DEFAULT_PREFERENCES, token: '' }, repos: {}, ignored: {}, manual: [], known: {}, last_scan: null, last_check: null };
const HISTORY_LIMIT = 5000;
class Storage {
  /** `vault`: { encrypt(metin), decrypt(base64) }. Verilmezse token düz metin saklanır. */
  constructor({ dataDir, downloadDir, vault = null } = {}) {
    this.vault = vault; this.lockedToken = ''; this.events = null;
    this.dataDir = dataDir || process.env.UPDATEPILOT_DATA_DIR || path.join(process.env.LOCALAPPDATA || os.homedir(), 'UpdatePilot');
    this.downloadDir = downloadDir || process.env.UPDATEPILOT_DOWNLOAD_DIR || path.join(os.homedir(), 'Downloads', 'UpdatePilot');
    fs.mkdirSync(this.dataDir, { recursive: true });
    this.configPath = path.join(this.dataDir, 'config.json');
    this.historyPath = path.join(this.dataDir, 'history.jsonl');
  }
  load() {
    const config = structuredClone(DEFAULTS);
    if (!fs.existsSync(this.configPath)) return config;
    let saved;
    try { saved = JSON.parse(fs.readFileSync(this.configPath, 'utf8').replace(/^\uFEFF/, '')); }
    catch (error) { throw new Error('Ayar dosyası okunamadı; mevcut veriler korunuyor: ' + error.message); }
    // Preserve the Python configuration before the first Node migration.
    const backup = this.configPath + '.python-backup';
    if (!fs.existsSync(backup)) fs.copyFileSync(this.configPath, backup);
    if (this.vault) this.removeToken(backup);
    for (const key of ['settings', 'repos', 'ignored', 'known']) {
      if (saved[key] && typeof saved[key] === 'object' && !Array.isArray(saved[key])) Object.assign(config[key], saved[key]);
    }
    config.manual = Array.isArray(saved.manual) ? saved.manual : [];
    config.last_scan = saved.last_scan || null; config.last_check = saved.last_check || null;
    const sealed = config.settings.token_encrypted; delete config.settings.token_encrypted;
    if (sealed) {
      // Başka bir Windows hesabında şifrelenmiş token çözülemez; yenisi girilene kadar olduğu gibi korunur.
      try { if (!this.vault) throw new Error(); config.settings.token = this.vault.decrypt(sealed); }
      catch { config.settings.token = ''; this.lockedToken = sealed; }
    } else if (config.settings.token && this.vault) this.save(config);
    return config;
  }
  removeToken(file) {
    try {
      const saved = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
      if (!saved.settings?.token) return;
      delete saved.settings.token; this.write(file, saved);
    } catch { /* Okunamayan yedek olduğu gibi kalır. */ }
  }
  save(config) {
    const { token, ...settings } = config.settings;
    if (token) this.lockedToken = '';
    if (token && this.vault) settings.token_encrypted = this.vault.encrypt(token);
    else if (this.lockedToken) settings.token_encrypted = this.lockedToken;
    else settings.token = token;
    this.write(this.configPath, { ...config, settings });
  }
  write(file, value) {
    const temp = file + '.tmp';
    fs.writeFileSync(temp, JSON.stringify(value, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(temp, file);
  }
  /** Geçmiş bir kez okunur; arayüz her saniye sorduğu için dosya yeniden okunmaz. */
  loadEvents() {
    if (this.events) return this.events;
    const lines = fs.existsSync(this.historyPath) ? fs.readFileSync(this.historyPath, 'utf8').split(/\r?\n/).filter(Boolean) : [];
    this.events = lines.slice(-HISTORY_LIMIT).flatMap(line => { try { return [JSON.parse(line)]; } catch { return []; } });
    if (lines.length > HISTORY_LIMIT) this.rewriteHistory();
    return this.events;
  }
  rewriteHistory() {
    const temp = this.historyPath + '.tmp';
    fs.writeFileSync(temp, this.events.map(event => JSON.stringify(event) + '\n').join(''), 'utf8');
    fs.renameSync(temp, this.historyPath);
  }
  append(type, program, detail = '') {
    const events = this.loadEvents(), event = { ts: new Date().toISOString(), type, program, detail };
    fs.appendFileSync(this.historyPath, JSON.stringify(event) + '\n', 'utf8');
    events.push(event);
    // Her kayıtta dosyayı yeniden yazmamak için sınır biraz aşılınca budanır.
    if (events.length > HISTORY_LIMIT + 500) { events.splice(0, events.length - HISTORY_LIMIT); this.rewriteHistory(); }
  }
  history(limit = 200) { return this.loadEvents().slice(-limit).reverse(); }
  clearHistory() { fs.writeFileSync(this.historyPath, '', 'utf8'); this.events = []; }
}
module.exports = { Storage, HISTORY_LIMIT };
