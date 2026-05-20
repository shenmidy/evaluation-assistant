const EPSILON = 0.0001;

/**
 * Normalize raw data matrix using min-max normalization.
 * @param {number[][]} matrix - Raw values [altIdx][criterionIdx]
 * @param {string[]} types - 'benefit' or 'cost' for each criterion
 * @returns {number[][]} normalized matrix
 */
function normalize(matrix, types) {
  const m = matrix.length;
  const n = matrix[0].length;
  const normalized = Array.from({ length: m }, () => Array(n).fill(0));

  for (let j = 0; j < n; j++) {
    const col = matrix.map(row => row[j]);
    const max = Math.max(...col);
    const min = Math.min(...col);

    for (let i = 0; i < m; i++) {
      if (max === min) {
        normalized[i][j] = 0.5 + EPSILON;
      } else if (types[j] === 'benefit') {
        normalized[i][j] = (matrix[i][j] - min) / (max - min) + EPSILON;
      } else {
        normalized[i][j] = (max - matrix[i][j]) / (max - min) + EPSILON;
      }
    }
  }
  return normalized;
}

/**
 * Calculate entropy-based objective weights.
 * @param {number[][]} normalized - Normalized data matrix
 * @returns {number[]} entropy weights per criterion
 */
function calcEntropyWeights(normalized) {
  const m = normalized.length;
  const n = normalized[0].length;
  const k = 1 / Math.log(m);

  const divergences = [];
  for (let j = 0; j < n; j++) {
    const sum = normalized.reduce((acc, row) => acc + row[j], 0);
    let entropy = 0;
    for (let i = 0; i < m; i++) {
      const pij = normalized[i][j] / sum;
      if (pij > 0) {
        entropy += pij * Math.log(pij);
      }
    }
    entropy = -k * entropy;
    divergences.push(1 - entropy);
  }

  const sumDiv = divergences.reduce((a, b) => a + b, 0);
  if (sumDiv === 0) {
    return divergences.map(() => 1 / n);
  }
  return divergences.map(d => d / sumDiv);
}

/**
 * Normalize user preference weights so they sum to 1.
 * @param {number[]} userWeights
 * @returns {number[]}
 */
function normalizeUserWeights(userWeights) {
  const sum = userWeights.reduce((a, b) => a + b, 0);
  if (sum === 0) return userWeights.map(() => 0);
  return userWeights.map(w => w / sum);
}

/**
 * Fuse entropy weights and user weights using the preference ratio.
 * @param {number[]} entropyWeights
 * @param {number[]} userWeightsNormalized
 * @param {number} alpha - user preference ratio (0-1)
 * @returns {number[]} final combined weights
 */
function calcFinalWeights(entropyWeights, userWeightsNormalized, alpha) {
  return entropyWeights.map((ew, j) => alpha * userWeightsNormalized[j] + (1 - alpha) * ew);
}

/**
 * Calculate final scores for each alternative.
 * @param {number[][]} normalized - Normalized data matrix
 * @param {number[]} finalWeights - Final combined weights
 * @returns {number[]} scores per alternative
 */
function calcScores(normalized, finalWeights) {
  return normalized.map(row =>
    row.reduce((sum, zij, j) => sum + zij * finalWeights[j], 0)
  );
}

module.exports = {
  normalize,
  calcEntropyWeights,
  normalizeUserWeights,
  calcFinalWeights,
  calcScores,
  EPSILON
};
