const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

// Add single criterion
router.post('/projects/:projectId/criteria', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) {
    return res.status(404).json({ success: false, message: '项目不存在' });
  }

  const { name, type, user_weight } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ success: false, message: '指标名称不能为空' });
  }
  if (!['benefit', 'cost'].includes(type)) {
    return res.status(400).json({ success: false, message: '指标类型必须为 benefit 或 cost' });
  }
  if (user_weight != null && user_weight < 0) {
    return res.status(400).json({ success: false, message: '用户偏好权重必须为非负数' });
  }

  const result = db.prepare(
    'INSERT INTO criteria (project_id, name, type, user_weight) VALUES (?, ?, ?, ?)'
  ).run(project.id, name.trim(), type, user_weight ?? 1);

  const criterion = db.prepare('SELECT * FROM criteria WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ success: true, message: '评价指标添加成功', data: criterion });
});

// Batch add criteria
router.post('/projects/:projectId/criteria/batch', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) {
    return res.status(404).json({ success: false, message: '项目不存在' });
  }

  const { criteria } = req.body;
  if (!Array.isArray(criteria) || criteria.length === 0) {
    return res.status(400).json({ success: false, message: '指标列表不能为空' });
  }

  for (const c of criteria) {
    if (!c.name || !c.name.trim()) {
      return res.status(400).json({ success: false, message: '指标名称不能为空' });
    }
    if (!['benefit', 'cost'].includes(c.type)) {
      return res.status(400).json({ success: false, message: '指标类型必须为 benefit 或 cost' });
    }
  }

  const insert = db.prepare(
    'INSERT INTO criteria (project_id, name, type, user_weight) VALUES (?, ?, ?, ?)'
  );
  const results = [];
  const insertMany = db.transaction((items) => {
    for (const c of items) {
      const result = insert.run(project.id, c.name.trim(), c.type, c.user_weight ?? 1);
      results.push({
        id: result.lastInsertRowid,
        project_id: Number(project.id),
        name: c.name.trim(),
        type: c.type,
        user_weight: c.user_weight ?? 1
      });
    }
  });
  insertMany(criteria);

  res.status(201).json({ success: true, message: '评价指标批量添加成功', data: results });
});

// Get criteria list
router.get('/projects/:projectId/criteria', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) {
    return res.status(404).json({ success: false, message: '项目不存在' });
  }

  const criteria = db.prepare(
    'SELECT * FROM criteria WHERE project_id = ? ORDER BY id'
  ).all(project.id);
  res.json({ success: true, message: '获取评价指标成功', data: criteria });
});

// Update criterion
router.put('/criteria/:criterionId', (req, res) => {
  const db = getDb();
  const criterion = db.prepare('SELECT * FROM criteria WHERE id = ?').get(req.params.criterionId);
  if (!criterion) {
    return res.status(404).json({ success: false, message: '评价指标不存在' });
  }

  const { name, type, user_weight } = req.body;
  if (type && !['benefit', 'cost'].includes(type)) {
    return res.status(400).json({ success: false, message: '指标类型必须为 benefit 或 cost' });
  }
  if (user_weight != null && user_weight < 0) {
    return res.status(400).json({ success: false, message: '用户偏好权重必须为非负数' });
  }

  db.prepare(
    'UPDATE criteria SET name = ?, type = ?, user_weight = ? WHERE id = ?'
  ).run(
    name ?? criterion.name,
    type ?? criterion.type,
    user_weight ?? criterion.user_weight,
    criterion.id
  );

  res.json({ success: true, message: '评价指标修改成功', data: { id: criterion.id } });
});

// Delete criterion
router.delete('/criteria/:criterionId', (req, res) => {
  const db = getDb();
  const criterion = db.prepare('SELECT * FROM criteria WHERE id = ?').get(req.params.criterionId);
  if (!criterion) {
    return res.status(404).json({ success: false, message: '评价指标不存在' });
  }

  db.prepare('DELETE FROM criteria WHERE id = ?').run(criterion.id);
  res.json({ success: true, message: '评价指标删除成功', data: { id: criterion.id } });
});

module.exports = router;
