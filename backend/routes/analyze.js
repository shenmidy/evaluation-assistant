const express = require('express');
const router = express.Router();
const { getDb } = require('../db');
const entropy = require('../utils/entropy');

// Execute analysis
router.post('/projects/:projectId/analyze', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) {
    return res.status(404).json({ success: false, message: '项目不存在' });
  }

  // Get alternatives
  const alternatives = db.prepare(
    'SELECT * FROM alternatives WHERE project_id = ? ORDER BY id'
  ).all(project.id);

  // Get criteria
  const criteria = db.prepare(
    'SELECT * FROM criteria WHERE project_id = ? ORDER BY id'
  ).all(project.id);

  // Validate
  if (alternatives.length < 2) {
    return res.status(400).json({ success: false, message: '请至少添加 2 个候选对象' });
  }
  if (criteria.length < 2) {
    return res.status(400).json({ success: false, message: '请至少添加 2 个评价指标' });
  }

  // Check user weights not all zero
  const userWeights = criteria.map(c => c.user_weight);
  if (userWeights.every(w => w === 0)) {
    return res.status(400).json({ success: false, message: '用户偏好权重不能全部为 0' });
  }

  // Build data matrix
  const matrix = [];
  for (const alt of alternatives) {
    const row = [];
    for (const crit of criteria) {
      const val = db.prepare(
        'SELECT value FROM values_data WHERE project_id = ? AND alternative_id = ? AND criterion_id = ?'
      ).get(project.id, alt.id, crit.id);
      if (!val) {
        return res.status(400).json({
          success: false,
          message: `"${alt.name}"在"${crit.name}"指标下的数据缺失，请先录入完整数据`
        });
      }
      row.push(val.value);
    }
    matrix.push(row);
  }

  // Run entropy calculation
  const types = criteria.map(c => c.type);
  const normalized = entropy.normalize(matrix, types);
  const entropyWeights = entropy.calcEntropyWeights(normalized);
  const normalizedUserWeights = entropy.normalizeUserWeights(userWeights);
  const finalWeights = entropy.calcFinalWeights(entropyWeights, normalizedUserWeights, project.preference_ratio);
  const scores = entropy.calcScores(normalized, finalWeights);

  // Build ranking
  const ranking = alternatives.map((alt, i) => ({
    alternative_id: Number(alt.id),
    name: alt.name,
    score: Math.round(scores[i] * 10000) / 10000,
    rank: 0
  }));
  ranking.sort((a, b) => b.score - a.score);
  ranking.forEach((item, i) => { item.rank = i + 1; });

  // Build weights result
  const weightsResult = criteria.map((crit, j) => ({
    criterion_id: Number(crit.id),
    criterion_name: crit.name,
    type: crit.type,
    entropy_weight: Math.round(entropyWeights[j] * 10000) / 10000,
    user_weight_normalized: Math.round(normalizedUserWeights[j] * 10000) / 10000,
    final_weight: Math.round(finalWeights[j] * 10000) / 10000
  }));

  // Save results and weights in transaction
  db.transaction(() => {
    // Clear old results
    db.prepare('DELETE FROM results WHERE project_id = ?').run(project.id);
    db.prepare('DELETE FROM weights WHERE project_id = ?').run(project.id);

    // Insert new results
    const insertResult = db.prepare(
      'INSERT INTO results (project_id, alternative_id, score, rank) VALUES (?, ?, ?, ?)'
    );
    for (const item of ranking) {
      insertResult.run(project.id, item.alternative_id, item.score, item.rank);
    }

    // Insert new weights
    const insertWeight = db.prepare(
      'INSERT INTO weights (project_id, criterion_id, entropy_weight, user_weight_normalized, final_weight) VALUES (?, ?, ?, ?, ?)'
    );
    for (const w of weightsResult) {
      insertWeight.run(project.id, w.criterion_id, w.entropy_weight, w.user_weight_normalized, w.final_weight);
    }
  })();

  const recommended = ranking[0];

  res.json({
    success: true,
    message: '分析计算成功',
    data: {
      project: {
        id: Number(project.id),
        name: project.name,
        preference_ratio: project.preference_ratio
      },
      recommended: recommended ? {
        alternative_id: recommended.alternative_id,
        name: recommended.name,
        score: recommended.score,
        rank: recommended.rank
      } : null,
      weights: weightsResult,
      ranking,
      normalized_matrix: normalized.map(row =>
        row.map(v => Math.round(v * 10000) / 10000)
      )
    }
  });
});

// Get analysis results
router.get('/projects/:projectId/results', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) {
    return res.status(404).json({ success: false, message: '项目不存在' });
  }

  const ranking = db.prepare(`
    SELECT r.alternative_id, a.name, r.score, r.rank
    FROM results r
    JOIN alternatives a ON r.alternative_id = a.id
    WHERE r.project_id = ?
    ORDER BY r.rank
  `).all(project.id);

  const weights = db.prepare(`
    SELECT w.criterion_id, c.name AS criterion_name,
           w.entropy_weight, w.user_weight_normalized, w.final_weight
    FROM weights w
    JOIN criteria c ON w.criterion_id = c.id
    WHERE w.project_id = ?
    ORDER BY w.criterion_id
  `).all(project.id);

  if (ranking.length === 0 && weights.length === 0) {
    return res.status(404).json({ success: false, message: '暂无分析结果，请先执行分析' });
  }

  res.json({
    success: true,
    message: '获取分析结果成功',
    data: { ranking, weights }
  });
});

// Get full project data
router.get('/projects/:projectId/full', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) {
    return res.status(404).json({ success: false, message: '项目不存在' });
  }

  const alternatives = db.prepare(
    'SELECT id, name FROM alternatives WHERE project_id = ? ORDER BY id'
  ).all(project.id);

  const criteria = db.prepare(
    'SELECT id, name, type, user_weight FROM criteria WHERE project_id = ? ORDER BY id'
  ).all(project.id);

  const values = db.prepare(
    'SELECT alternative_id, criterion_id, value FROM values_data WHERE project_id = ?'
  ).all(project.id);

  const results = db.prepare(`
    SELECT r.alternative_id, a.name, r.score, r.rank
    FROM results r
    JOIN alternatives a ON r.alternative_id = a.id
    WHERE r.project_id = ?
    ORDER BY r.rank
  `).all(project.id);

  const weights = db.prepare(`
    SELECT w.criterion_id, c.name AS criterion_name,
           w.entropy_weight, w.user_weight_normalized, w.final_weight
    FROM weights w
    JOIN criteria c ON w.criterion_id = c.id
    WHERE w.project_id = ?
  `).all(project.id);

  res.json({
    success: true,
    message: '获取项目完整数据成功',
    data: { project, alternatives, criteria, values, results, weights }
  });
});

module.exports = router;
