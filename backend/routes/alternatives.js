const express = require('express');
const router = express.Router();
const { getDb } = require('../db');

// Add single alternative
router.post('/projects/:projectId/alternatives', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) {
    return res.status(404).json({ success: false, message: '项目不存在' });
  }

  const { name } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ success: false, message: '候选对象名称不能为空' });
  }

  const result = db.prepare(
    'INSERT INTO alternatives (project_id, name) VALUES (?, ?)'
  ).run(project.id, name.trim());

  const alt = db.prepare('SELECT * FROM alternatives WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ success: true, message: '候选对象添加成功', data: alt });
});

// Batch add alternatives
router.post('/projects/:projectId/alternatives/batch', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) {
    return res.status(404).json({ success: false, message: '项目不存在' });
  }

  const { alternatives } = req.body;
  if (!Array.isArray(alternatives) || alternatives.length === 0) {
    return res.status(400).json({ success: false, message: '候选对象列表不能为空' });
  }

  const insert = db.prepare('INSERT INTO alternatives (project_id, name) VALUES (?, ?)');
  const results = [];
  const insertMany = db.transaction((items) => {
    for (const name of items) {
      if (!name || !name.trim()) continue;
      const result = insert.run(project.id, name.trim());
      results.push({
        id: result.lastInsertRowid,
        project_id: Number(project.id),
        name: name.trim()
      });
    }
  });
  insertMany(alternatives);

  res.status(201).json({ success: true, message: '候选对象批量添加成功', data: results });
});

// Get alternatives list
router.get('/projects/:projectId/alternatives', (req, res) => {
  const db = getDb();
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) {
    return res.status(404).json({ success: false, message: '项目不存在' });
  }

  const alternatives = db.prepare(
    'SELECT * FROM alternatives WHERE project_id = ? ORDER BY id'
  ).all(project.id);
  res.json({ success: true, message: '获取候选对象成功', data: alternatives });
});

// Update alternative
router.put('/alternatives/:alternativeId', (req, res) => {
  const db = getDb();
  const alt = db.prepare('SELECT * FROM alternatives WHERE id = ?').get(req.params.alternativeId);
  if (!alt) {
    return res.status(404).json({ success: false, message: '候选对象不存在' });
  }

  const { name } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ success: false, message: '候选对象名称不能为空' });
  }

  db.prepare('UPDATE alternatives SET name = ? WHERE id = ?').run(name.trim(), alt.id);
  res.json({ success: true, message: '候选对象修改成功', data: { id: alt.id } });
});

// Delete alternative
router.delete('/alternatives/:alternativeId', (req, res) => {
  const db = getDb();
  const alt = db.prepare('SELECT * FROM alternatives WHERE id = ?').get(req.params.alternativeId);
  if (!alt) {
    return res.status(404).json({ success: false, message: '候选对象不存在' });
  }

  db.prepare('DELETE FROM alternatives WHERE id = ?').run(alt.id);
  res.json({ success: true, message: '候选对象删除成功', data: { id: alt.id } });
});

module.exports = router;
