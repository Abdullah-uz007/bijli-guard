// Engine state + SMS log, persisted to a JSON file (debounced).
const fs = require('fs');
const path = require('path');
const { createState } = require('./engine');

function createStore(file, river) {
  let data = { state: createState(river), log: [] };
  try {
    if (fs.existsSync(file)) data = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    console.warn('state file unreadable, starting fresh:', err.message);
  }
  let logSeq = data.log.reduce((m, e) => Math.max(m, e.id || 0), 0);
  let timer = null;

  const store = {
    get state() { return data.state; },
    get log() { return data.log; },
    addLog(entry) {
      const e = { id: ++logSeq, ...entry };
      data.log.push(e);
      if (data.log.length > 300) data.log.splice(0, data.log.length - 300);
      store.save();
      return e;
    },
    save() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, JSON.stringify(data));
      }, 300);
    },
    // Fresh event for a rehearsal; observers added at runtime are kept.
    reset() {
      const observers = data.state.observers;
      data = { state: createState(river), log: [] };
      Object.assign(data.state.observers, observers);
      logSeq = 0;
      store.save();
    },
  };
  return store;
}

module.exports = { createStore };
