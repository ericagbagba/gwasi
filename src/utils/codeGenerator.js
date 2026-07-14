// Génération de codes alphanumériques aléatoires pour le pool de codes par base.
// Format par défaut : 5 caractères [A-Z0-9], sans caractères ambigus (I, O, 0, 1).

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const generateCode = (length = 5) => {
  let out = '';
  const arr = new Uint32Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
    for (let i = 0; i < length; i++) out += ALPHABET[arr[i] % ALPHABET.length];
  } else {
    for (let i = 0; i < length; i++) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return out;
};

export const generateCodeBatch = (count, length = 5) => {
  const set = new Set();
  let safety = 0;
  while (set.size < count && safety < count * 5) {
    set.add(generateCode(length));
    safety++;
  }
  return Array.from(set);
};

// Génère un suffixe numérique (utilisé pour dériver une IP)
export const numericSuffix = (code) => {
  const m = String(code).match(/(\d+)$/);
  return m ? m[1] : '0';
};

export const isValidCode = (code) => /^[A-Z0-9]{3,12}$/.test(String(code || '').toUpperCase());
